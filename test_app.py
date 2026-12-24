import base64
import io
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import pyotp
import zxingcpp
from PIL import Image

from app import create_app


class AuthTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name)
        self.app = create_app(self.path)
        self.app.testing = True
        self.client = self.app.test_client()
        self.creds = dict(name="student", password="Bầu trời rộng màu xanh!")
        self.now = 1800000000
        clock = patch("app.time.time", side_effect=lambda: self.now)
        clock.start()
        self.addCleanup(clock.stop)

    def post(self, action, status=200, **data):
        response = self.client.post("/api/" + action, json=data, headers={"X-AuthLab": "1"})
        self.assertEqual(response.status_code, status, action)
        return response.json

    def join(self):
        self.post("register", 201, **self.creds)
        self.post("login", **self.creds)

    def setup_otp(self):
        result = self.post("setup", password=self.creds["password"])
        image = Image.open(io.BytesIO(base64.b64decode(result["qr"])))
        uri = zxingcpp.read_barcode(image).text
        otp = pyotp.parse_uri(uri)
        self.assertEqual(otp.issuer, "AuthLab")
        self.assertEqual(otp.name, "student")
        self.assertTrue(otp.secret == result["secret"])
        return otp

    def test_password_policy_and_storage(self):
        for weak in ("abc", "password-long-long", "abcd" * 5, "student2026-hoctap"):
            self.post("register", 400, name="student", password=weak)
        self.join()
        self.post("register", 409, **self.creds)
        with sqlite3.connect(self.path / "authlab.sqlite3") as db:
            encoded = db.execute("SELECT password_hash FROM users").fetchone()[0]
        db.close()
        self.assertTrue(encoded.startswith("$argon2id$"))
        self.assertNotIn(self.creds["password"], encoded)
        self.post("logout")
        self.assertIsNone(self.post("state")["name"])
        self.post("login", 401, name="student", password="wrong")
        self.post("register", 201, name="second", password=self.creds["password"])
        self.post("login", name="second", password=self.creds["password"])
        self.assertEqual(len(self.post("state")["history"]), 2)

    def test_mfa_lifecycle(self):
        self.join()
        previous = self.client
        self.client = self.app.test_client()
        self.post("login", **self.creds)
        self.post("setup", 400, password="wrong")
        otp = self.setup_otp()
        self.assertFalse(self.post("state")["mfa"])
        self.post("enable", 400, otp="bad")
        self.post("enable", otp=otp.at(self.now))
        self.assertTrue(self.post("state")["mfa"])
        self.client = previous
        self.assertIsNone(self.post("state")["name"])
        self.client = create_app(self.path).test_client()
        self.assertTrue(self.post("login", **self.creds)["pending"])
        self.assertNotIn("history", self.post("state"))
        self.post("setup", 403, password=self.creds["password"])
        self.post("verify", 400, otp=otp.at(self.now))
        self.now += 60
        self.post("verify", 400, otp=otp.at(self.now - 30))
        self.post("verify", otp=otp.at(self.now))
        self.assertTrue(any(not row["ok"] for row in self.post("state")["history"]))
        self.post("disable", 400, password=self.creds["password"], otp=otp.at(self.now))
        self.now += 30
        self.post("disable", password=self.creds["password"], otp=otp.at(self.now))
        self.post("logout")
        self.assertFalse(self.post("login", **self.creds)["pending"])

    def test_expiration(self):
        self.join()
        otp = self.setup_otp()
        self.now += 301
        self.post("enable", 400, otp=otp.at(self.now))
        self.assertFalse(self.post("state")["mfa"])
        otp = self.setup_otp()
        self.post("enable", otp=otp.at(self.now))
        self.now += 3601
        self.assertIsNone(self.post("state")["name"])
        self.post("login", **self.creds)
        self.now += 301
        self.post("verify", 401, otp=otp.at(self.now))

    def test_rate_limit_and_request_header(self):
        self.assertEqual(self.client.post("/api/register", json=self.creds).status_code, 403)
        self.join()
        for _ in range(7):
            self.post("login", 401, name="student", password="wrong")
        self.post("login", 429, **self.creds)
        self.now += 61
        self.post("login", **self.creds)
        otp = self.setup_otp()
        for _ in range(5):
            self.post("enable", 400, otp="")
        self.post("enable", 429, otp=otp.at(self.now))
        self.now += 61
        self.post("enable", otp=otp.at(self.now))
