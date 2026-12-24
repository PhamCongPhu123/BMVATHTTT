const $ = id => document.getElementById(id)
const tabs = document.querySelectorAll('.tabs button')
function show(index) {
  tabs.forEach((tab,i) => tab.setAttribute('aria-pressed',i===index))
  document.querySelectorAll('.grid').forEach((panel,i) => panel.hidden=i!==index)
}
tabs.forEach((tab,i) => tab.onclick=()=>show(i))
$('help').onclick=()=>document.querySelector('dialog').showModal()

const password = $('pwd')
function passwordRules(input){
  const value=input.normalize('NFC')
  const length=Array.from(value).length
  const common=/password|matkhau|mật khẩu|qwerty|123456|admin|letmein/i.test(value)
  const repeated=/^(.*?)\1+$/u.test(value) || /(.)\1{3}/u.test(value)
  return [
    [length>=15 && length<=128,'Từ 15 đến 128 ký tự (hiện có '+length+')'],
    [length && !common,'Tránh các chuỗi phổ biến'],
    [length && !repeated,'Tránh mẫu lặp dễ đoán']
  ]
}
function renderRules(target,rules){
  target.replaceChildren(...rules.map(([pass,text])=>{
    const item=document.createElement('li')
    item.classList.toggle('ok',!!pass)
    item.textContent=text
    return item
  }))
}
function assess(){
  const length=Array.from(password.value.normalize('NFC')).length
  const rules=passwordRules(password.value)
  renderRules($('checks'),rules)
  const score=!length?0:!rules[1][0]||!rules[2][0]||length<8?1:length<15?2:length<20?3:4
  $('grade').textContent=['Chưa nhập','Yếu','Trung bình','Khá','Mạnh'][score]
  document.documentElement.style.setProperty('--tone',['#607474','#d74440','#ad6600','#00778c','#007b60'][score])
  document.querySelectorAll('i').forEach((bar,i)=>bar.classList.toggle('on',i<score))
  $('hint').textContent=score<3?'Hãy thử một cụm từ dài gồm nhiều từ ngẫu nhiên.':'Đạt tiêu chí mẫu. Luôn dùng mật khẩu riêng cho mỗi tài khoản.'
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
let timer
function resetResult(){
  clearInterval(timer)
  $('progress').value=0
  $('run').textContent='Chạy mô phỏng　 →'
  $('result').textContent='Chọn kịch bản và chạy mô phỏng.'
}
$('scenario').onchange=resetResult
$('run').onclick=()=>{
  if($('run').textContent==='Dừng mô phỏng') return resetResult()
  const weak=$('scenario').selectedIndex===0
  resetResult()
  $('run').textContent='Dừng mô phỏng'
  $('result').textContent='Chuẩn bị dữ liệu minh họa…'
  timer=setInterval(()=>{
    const percent=$('progress').value+=5
    $('result').textContent=percent+'% · '+(percent<50?'Kiểm tra nhóm phổ biến…':'Kiểm tra phần còn lại của tập mẫu…')
    if((weak && percent===30) || percent===100){
      clearInterval(timer)
      $('run').textContent='Chạy lại mô phỏng'
      $('result').textContent=weak?
        'Mẫu yếu · Tìm thấy trong nhóm mật khẩu phổ biến. Hãy đổi sang mật khẩu dài và duy nhất.':
        'Mẫu mạnh · Không tìm thấy trong tập thử minh họa. Vẫn cần MFA để phòng trường hợp mật khẩu bị lộ.'
    }
  },200)
}
$('toMfa').onclick=()=>show(2)
assess()
