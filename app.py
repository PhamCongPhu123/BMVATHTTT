"""AuthLab classroom application. Run with python app.py."""
import base64
import hashlib
import io
import re
import secrets
import sqlite3
import time
import unicodedata
from pathlib import Path

import pyotp
import qrcode
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from cryptography.fernet import Fernet
from flask import Flask, g, request

ROOT = Path(__file__).resolve().parent
HASHER = PasswordHasher()
SCHEMA = """
CREATE TABLE IF NOT EXISTS users (
    name TEXT PRIMARY KEY, password_hash TEXT NOT NULL,
    totp BLOB, last_step INTEGER DEFAULT -1
);
CREATE TABLE IF NOT EXISTS sessions (
    digest TEXT PRIMARY KEY, name TEXT NOT NULL,
    pending INTEGER NOT NULL, expires INTEGER NOT NULL,
    enrollment BLOB, deadline INTEGER
);
CREATE TABLE IF NOT EXISTS history (
    name TEXT NOT NULL, stamp INTEGER NOT NULL,
    event TEXT NOT NULL, ok INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS personal ON history(name, stamp);
CREATE TABLE IF NOT EXISTS attempts (bucket TEXT, stamp INTEGER);
"""


def password_error(value, name):
    if not 15 <= len(value) <= 128:
        return "Dùng từ 15 đến 128 ký tự."
    if re.search(r"password|matkhau|mật khẩu|qwerty|123456|admin|letmein", value, re.I):
        return "Tránh các chuỗi phổ biến."
    if re.fullmatch(r"(.+?)\1+", value) or re.search(r"(.)\1{3}", value):
        return "Tránh mẫu lặp dễ đoán."
    if name in value.lower() or value == "Mây-Rừng-Đèn-Sỏi-84!":
        return "Tránh tên tài khoản và mật khẩu mẫu của bài thực hành."


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def valid_password(encoded, value):
    try:
        return HASHER.verify(encoded, value)
    except VerifyMismatchError:
        return False


def error(message, status=400):
    return {"error": message}, status


def log(event, ok=True):
    g.db.execute("INSERT INTO history VALUES (?, ?, ?, ?)", (g.name, g.now, event, ok))


def limited(bucket, limit):
    count = g.db.execute("SELECT count(*) FROM attempts WHERE bucket=?", (bucket,)).fetchone()[0]
    if count >= limit:
        return True
    g.db.execute("INSERT INTO attempts VALUES (?, ?)", (bucket, g.now))
    return False


def create_app(directory=ROOT / "instance"):
    app = Flask(__name__, static_folder="web", static_url_path="")
    app.config["MAX_CONTENT_LENGTH"] = 4096
    directory.mkdir(mode=0o700, parents=True, exist_ok=True)
    database = directory / "authlab.sqlite3"
    key = directory / "mfa.key"
    if not key.exists() and not database.exists():
        with key.open("xb") as f:
            f.write(Fernet.generate_key())
        key.chmod(0o600)
    cipher = Fernet(key.read_bytes())
    with sqlite3.connect(database) as db:
        db.executescript(SCHEMA)
    db.close()
    dummy = HASHER.hash(secrets.token_urlsafe())

    @app.get("/")
    def index():
        return app.send_static_file("index.html")

    @app.after_request
    def secure(response):
        response.headers.update({
            "Cache-Control": "no-store",
            "Content-Security-Policy": "default-src 'self'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
        })
        return response

    @app.post("/api/<action>")
    def api(action):
        # Only same-origin JavaScript can send this custom header without CORS.
        if request.headers.get("X-AuthLab") != "1" or not request.is_json:
            return error("Yêu cầu không hợp lệ.", 403)
        data = request.get_json(silent=True)
        if not isinstance(data, dict) or any(not isinstance(x, str) for x in data.values()):
            return error("Dữ liệu không hợp lệ.")
        try:
            for x in data.values():
                x.encode()
        except UnicodeError:
            return error("Ký tự không hợp lệ.")
        g.token = digest(request.cookies.get("session", ""))
        g.db = sqlite3.connect(database, timeout=10)
        g.db.row_factory = sqlite3.Row
        try:
            # Serialize decisions so two requests cannot consume the same OTP.
            with g.db:
                g.db.execute("BEGIN IMMEDIATE")
                g.now = int(time.time())
                g.db.execute("DELETE FROM attempts WHERE stamp<=?", (g.now - 60,))
                g.db.execute("DELETE FROM sessions WHERE expires<=?", (g.now,))
                return handle(action, data)
        finally:
            g.db.close()

    def session(pending=False, revoke_all=False):
        token = secrets.token_urlsafe(32)
        lifetime = 300 if pending else 3600
        if revoke_all:
            g.db.execute("DELETE FROM sessions WHERE name=?", (g.name,))
        g.db.execute("DELETE FROM sessions WHERE digest=?", (g.token,))
        g.db.execute("INSERT INTO sessions(digest,name,pending,expires) VALUES (?,?,?,?)",
                     (digest(token), g.name, pending, g.now + lifetime))
        response = app.json.response(name=g.name, pending=pending)
        response.set_cookie("session", token, max_age=lifetime, httponly=True,
                            secure=request.is_secure or (request.origin or "").startswith("https://"),
                            samesite="Strict")
        return response

    def handle(action, data):
        db = g.db
        password = unicodedata.normalize("NFC", data.get("password", ""))
        if action in ("register", "login"):
            g.name = data.get("name", "").strip().lower()
            if not re.fullmatch("[a-z0-9_]{4,32}", g.name):
                return error("Tên cần 4–32 chữ cái không dấu, số hoặc dấu gạch dưới.")
            if action == "register":
                message = password_error(password, g.name)
                if message:
                    return error(message)
                if limited("register", 20):
                    return error("Quá nhiều đăng ký. Thử lại sau một phút.", 429)
                if db.execute("SELECT 1 FROM users WHERE name=?", (g.name,)).fetchone():
                    return error("Tên tài khoản đã được sử dụng.", 409)
                db.execute("INSERT INTO users(name,password_hash) VALUES (?,?)",
                           (g.name, HASHER.hash(password)))
                log("Đã tạo tài khoản")
                return {"created": True}, 201
            if limited("login:" + g.name, 8) or limited("global", 60):
                return error("Quá nhiều lần thử. Chờ một phút.", 429)
            user = db.execute("SELECT * FROM users WHERE name=?", (g.name,)).fetchone()
            if not valid_password(user["password_hash"] if user else dummy, password) or not user:
                if user:
                    log("Sai mật khẩu", False)
                return error("Sai tài khoản hoặc mật khẩu.", 401)
            pending = bool(user["totp"])
            log("Chờ xác thực OTP" if pending else "Đăng nhập bằng mật khẩu")
            return session(pending)

        if action == "logout":
            db.execute("DELETE FROM sessions WHERE digest=?", (g.token,))
            response = app.json.response(ok=True)
            response.delete_cookie("session")
            return response
        row = db.execute("""SELECT * FROM sessions JOIN users USING(name)
                            WHERE digest=?""", (g.token,)).fetchone()
        if not row:
            return {"name": None} if action == "state" else error("Phiên đã hết hạn. Đăng nhập lại.", 401)
        g.name = row["name"]
        if action == "state":
            if row["pending"]:
                return {"pending": True, "name": g.name}
            events = db.execute("""SELECT stamp,event,ok FROM history WHERE name=?
                                   ORDER BY rowid DESC LIMIT 12""", (g.name,))
            return {"name": g.name, "mfa": bool(row["totp"]), "history": [dict(e) for e in events]}
        if bool(row["pending"]) != (action == "verify"):
            return error("Phiên không phù hợp. Tải lại trang.", 403)
        if action in ("setup", "disable"):
            if bool(row["totp"]) != (action == "disable"):
                return error("Trạng thái MFA đã thay đổi.", 409)
            if limited("confirm:" + g.name, 6):
                return error("Quá nhiều lần thử. Chờ một phút.", 429)
            if not valid_password(row["password_hash"], password):
                log("Xác nhận mật khẩu thất bại", False)
                return error("Mật khẩu không đúng.")
        if action == "setup":
            secret = pyotp.random_base32()
            uri = pyotp.TOTP(secret).provisioning_uri(name=g.name, issuer_name="AuthLab")
            image = io.BytesIO()
            qrcode.make(uri).save(image, format="PNG")
            db.execute("UPDATE sessions SET enrollment=?,deadline=? WHERE digest=?",
                       (cipher.encrypt(secret.encode()), g.now + 300, g.token))
            return {"qr": base64.b64encode(image.getvalue()).decode(), "secret": secret}
        if action not in ("enable", "disable", "verify"):
            return error("Thao tác không hợp lệ.")
        source = row["enrollment"] if action == "enable" else row["totp"]
        if not source or (action == "enable" and row["deadline"] <= g.now):
            return error("Hãy tạo và quét mã QR mới.")
        if limited("otp:" + g.name, 5):
            return error("Quá nhiều lần thử OTP. Chờ một phút.", 429)
        code = data.get("otp", "")
        step = g.now // 30
        totp = pyotp.TOTP(cipher.decrypt(source).decode())
        if (not re.fullmatch("[0-9]{6}", code) or step <= row["last_step"]
                or not totp.verify(code, for_time=g.now)):
            log("OTP bị từ chối", False)
            return error("Mã sai, hết hạn hoặc đã dùng. Chờ mã mới trên điện thoại.")
        if action == "verify":
            db.execute("UPDATE users SET last_step=? WHERE name=?", (step, g.name))
            log("Đăng nhập bằng mật khẩu và OTP")
            return session()
        enable = action == "enable"
        db.execute("UPDATE users SET totp=?,last_step=? WHERE name=?",
                   (source if enable else None, step if enable else -1, g.name))
        log("Đã bật MFA" if enable else "Đã tắt MFA")
        return session(revoke_all=True)

    return app


if __name__ == "__main__":
    from waitress import serve
    application = create_app()
    print("AuthLab: http://127.0.0.1:8000   (Ctrl+C to stop)", flush=True)
    serve(application, host="127.0.0.1", port=8000, max_request_body_size=8192)
