const $ = id => document.getElementById(id)
const tabs = document.querySelectorAll('.tabs button')
function show(index) {
  tabs.forEach((tab,i) => tab.setAttribute('aria-pressed',i===index))
  document.querySelectorAll('.grid').forEach((panel,i) => panel.hidden=i!==index)
}
tabs.forEach((tab,i) => tab.onclick=()=>show(i))
$('help').onclick=()=>document.querySelector('dialog').showModal()

const password = $('pwd')
function assess(){
  const value=password.value.normalize('NFC')
  const length=Array.from(value).length
  const common=/password|matkhau|mật khẩu|qwerty|123456|admin|letmein/i.test(value)
  const repeated=/^(.*?)\1+$/u.test(value) || /(.)\1{3}/u.test(value)
  const rules=[
    [length>=15,'Tối thiểu 15 ký tự (hiện có '+length+')'],
    [length && !common,'Tránh các chuỗi phổ biến'],
    [length && !repeated,'Tránh mẫu lặp dễ đoán']
  ]
  const score=!length?0:common||repeated||length<8?1:length<15?2:length<20?3:4
  $('grade').textContent=['Chưa nhập','Yếu','Trung bình','Khá','Mạnh'][score]
  document.documentElement.style.setProperty('--tone',['#607474','#d74440','#ad6600','#00778c','#007b60'][score])
  document.querySelectorAll('i').forEach((bar,i)=>bar.classList.toggle('on',i<score))
  $('hint').textContent=score<3?'Hãy thử một cụm từ dài gồm nhiều từ ngẫu nhiên.':'Đạt tiêu chí mẫu. Luôn dùng mật khẩu riêng cho mỗi tài khoản.'
  $('checks').replaceChildren(...rules.map(([pass,text])=>{
    const item=document.createElement('li')
    item.classList.toggle('ok',!!pass)
    item.textContent=text
    return item
  }))
  $('scenario').selectedIndex=score>=3?1:0
  resetResult()
}
function reveal(show){
  password.type=show?'text':'password'
  $('eye').setAttribute('aria-label',show?'Ẩn mật khẩu':'Hiện mật khẩu')
  $('eye').style.color=show?'#008563':''
}
$('eye').onclick=()=>reveal(password.type==='password')
password.oninput=assess
for(const [id,sample] of [['weak','123456'],['strong','Mây-Rừng-Đèn-Sỏi-84!']]){
  $(id).onclick=()=>{
    password.value=sample
    reveal(true)
    assess()
  }
}
$('next').onclick=()=>show(1)
function resetResult(){
  $('result').textContent='Chọn kịch bản và chạy mô phỏng.'
}
$('scenario').onchange=resetResult
$('run').onclick=()=>{
  $('result').textContent=$('scenario').selectedIndex===0?
    'Mẫu yếu · Tìm thấy ngay trong nhóm mật khẩu phổ biến. Hãy đổi sang mật khẩu dài và duy nhất.':
    'Mẫu mạnh · Không tìm thấy trong tập thử minh họa. Vẫn cần bật MFA để phòng trường hợp mật khẩu bị lộ.'
}
$('toMfa').onclick=()=>show(2)
function resetLogin(){
  $('otpBox').hidden=!$('mfa').checked
  $('otp').value=''
  $('code').textContent=String(100000+Math.floor(Math.random()*900000))
  $('decision').textContent='Đang chờ đăng nhập…'
}
$('mfa').onchange=resetLogin
$('login').onclick=()=>{
  const valid=$('otp').value===$('code').textContent
  $('decision').textContent=!$('mfa').checked?
    'Đã cấp quyền · Bất kỳ ai biết mật khẩu đều có thể vào tài khoản.':
    valid?'Đã cấp quyền · Cả hai yếu tố đều hợp lệ.':'Đã chặn · Mật khẩu đúng nhưng thiếu mã hoặc mã không hợp lệ.'
  if(valid){
    const used=$('code').textContent
    do { $('code').textContent=String(100000+Math.floor(Math.random()*900000)) } while($('code').textContent===used)
    $('otp').value=''
  }
}
resetLogin()
assess()
