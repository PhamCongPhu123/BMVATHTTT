let registering=false
let mfaEnabled=false

function notice(message='',error=false){
  $('notice').hidden=!message
  $('notice').textContent=message
  $('notice').classList.toggle('error',error)
}

async function api(action,data={}){
  const response=await fetch('/api/'+action,{
    method:'POST',
    headers:{'Content-Type':'application/json','X-AuthLab':'1'},
    body:JSON.stringify(data)
  })
  if(!response.headers.get('content-type')?.includes('application/json')){
    throw new Error('Cần chạy máy chủ AuthLab bằng start.cmd hoặc python app.py.')
  }
  const result=await response.json()
  if(!response.ok){
    if(response.status===401 && action!=='login') render({})
    throw new Error(result.error)
  }
  return result
}

function bind(id,callback){
  const element=$(id)
  const event=element.tagName==='FORM'?'submit':'click'
  element.addEventListener(event, async e=>{
    e.preventDefault()
    notice()
    const buttons=document.querySelectorAll('#account button')
    buttons.forEach(b=>b.disabled=true)
    try{
      await callback()
    }catch(error){
      notice(error instanceof TypeError?'Không kết nối được. Kiểm tra máy chủ Python.':error.message,true)
    }finally{
      buttons.forEach(b=>b.disabled=false)
    }
  })
}

function mode(signup){
  registering=signup
  $('signUp').setAttribute('aria-pressed',signup)
  $('signIn').setAttribute('aria-pressed',!signup)
  $('pass').value=''
  $('pass').autocomplete=signup?'new-password':'current-password'
  $('pass').placeholder=signup?'Từ 15 đến 128 ký tự':'Nhập mật khẩu'
  $('submit').textContent=signup?'Tạo tài khoản →':'Đăng nhập →'
  $('policy').hidden=!signup
  checkRegistration()
  notice()
}

function checkRegistration(){
  const value=$('pass').value.normalize('NFC')
  const name=$('username').value.trim().toLowerCase()
  const rules=passwordRules(value)
  rules.push([value && name && !value.toLowerCase().includes(name) && value!=='Mây-Rừng-Đèn-Sỏi-84!',
    'Khác tên tài khoản và mẫu công khai'])
  renderRules($('regRules'),rules)
}

function clearQr(){
  $('enroll').reset()
  $('enroll').hidden=true
  $('qr').removeAttribute('src')
  $('secret').textContent=''
  $('enroll').querySelector('details').open=false
  $('settings').hidden=false
}

function eventRow(item){
  const row=document.createElement('div')
  row.classList.toggle('failed',!item.ok)
  const time=document.createElement('time')
  time.textContent=new Date(item.stamp*1000).toLocaleString('vi-VN')
  row.append(item.event,time)
  return row
}

function render(state){
  clearQr()
  $('settings').reset()
  $('challenge').reset()
  $('credentials').reset()
  mode(false)
  const member=state.name && !state.pending
  $('guest').hidden=!!state.name
  $('challenge').hidden=!state.pending
  $('member').hidden=$('activity').hidden=!member
  $('instructions').hidden=!!member
  $('events').replaceChildren(...(state.history||[]).map(eventRow))
  $('challengeName').textContent=state.name||''
  $('displayName').textContent=member?state.name:''
  if(!member) return
  mfaEnabled=state.mfa
  $('disableBox').hidden=!mfaEnabled
  $('disableCode').disabled=!mfaEnabled
  $('disableCode').required=mfaEnabled
  $('status').textContent=mfaEnabled?'Đã bật':'Chưa bật'
  $('status').classList.toggle('off',!mfaEnabled)
  $('configure').textContent=mfaEnabled?'Tắt MFA':'Tạo mã QR để bật MFA'
  $('configure').classList.toggle('danger',mfaEnabled)
  $('memberHint').textContent=mfaEnabled?
    'Đăng xuất và thử đăng nhập lại bằng mã mới. Chỉ tắt MFA khi bạn muốn gỡ thiết bị.':
    'Tạm dừng trình chiếu trước khi tạo QR. Giữ kín mã và không xóa mục AuthLab trên điện thoại khi MFA đang bật.'
}

async function refresh(){
  render(await api('state'))
}
bind('signUp',()=>mode(true))
bind('signIn',()=>mode(false))
$('username').oninput=$('pass').oninput=checkRegistration
bind('credentials',async()=>{
  const data={name:$('username').value,password:$('pass').value}
  if(registering){
    await api('register',data)
    mode(false)
    notice('Đã tạo tài khoản. Nhập lại mật khẩu để đăng nhập.')
  }else{
    const state=await api('login',data)
    $('pass').value=''
    if(state.pending) render(state)
    else await refresh()
  }
})
bind('challenge',async()=>{
  const otp=$('otp').value
  $('otp').value=''
  await api('verify',{otp})
  await refresh()
})
bind('settings',async()=>{
  const data={password:$('confirm').value,otp:$('disableCode').value}
  $('settings').reset()
  if(mfaEnabled){
    await api('disable',data)
    await refresh()
    notice('MFA đã tắt. Lần đăng nhập sau chỉ cần mật khẩu.')
  }else{
    const result=await api('setup',data)
    $('settings').hidden=true
    $('qr').src='data:image/png;base64,'+result.qr
    $('secret').textContent=result.secret
    $('enroll').hidden=false
  }
})
bind('enroll',async()=>{
  const otp=$('activation').value
  $('activation').value=''
  await api('enable',{otp})
  await refresh()
  notice('Đã bật MFA. Đăng xuất và đợi mã mới trên điện thoại để thử đăng nhập.')
})
bind('restart',clearQr)
bind('refresh',refresh)
for(const id of ['cancel','logout']){
  bind(id,async()=>{
    await api('logout')
    render({})
  })
}
tabs.forEach((tab,index)=>tab.addEventListener('click',()=>{
  if(index!==2) clearQr()
}))
refresh().then(()=>{
  if($('guest').hidden) show(2)
}).catch(()=>notice('Mở web bằng start.cmd hoặc python app.py để sử dụng tài khoản.',true))
