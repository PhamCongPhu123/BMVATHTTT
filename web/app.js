const $ = id => document.getElementById(id)
const tabs = document.querySelectorAll('.tabs button')
function show(index) {
  tabs.forEach((tab,i) => tab.setAttribute('aria-pressed',i===index))
  document.querySelectorAll('.grid').forEach((panel,i) => panel.hidden=i!==index)
}
tabs.forEach((tab,i) => tab.onclick=()=>show(i))
$('help').onclick=()=>document.querySelector('dialog').showModal()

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

const samples=['A','B']
function assess(key){
  const card=$('card'+key)
  const value=$('pwd'+key).value.normalize('NFC')
  const length=Array.from(value).length
  const rules=passwordRules(value)
  renderRules(card.querySelector('ul'),rules)
  let score=0
  if(length){
    if(!rules[1][0] || !rules[2][0] || length<8) score=1
    else if(length<15) score=2
    else score=length<20?3:4
  }
  const grade=['Chưa nhập','Yếu','Trung bình','Khá','Mạnh'][score]
  card.querySelector('.grade').textContent=grade
  card.dataset.score=score
  card.querySelectorAll('i').forEach((bar,i)=>bar.classList.toggle('on',i<score))
  $('description'+key).textContent=' · '+length+' ký tự · '+grade
}

for(const key of samples){
  const field=$('pwd'+key)
  const card=$('card'+key)
  const eye=card.querySelector('.eye')
  eye.onclick=()=>{
    const shown=field.type==='text'
    field.type=shown?'password':'text'
    eye.textContent=shown?'Hiện':'Ẩn'
    eye.setAttribute('aria-label',eye.textContent+' mật khẩu '+key)
  }
  field.oninput=()=>{
    assess(key)
    // Measurements belong to a specific pair, even if the grades stay the same.
    $('measurements').reset()
  }
  card.querySelector('.restore').onclick=()=>{
    if(field.value!==field.defaultValue){
      field.value=field.defaultValue
      field.oninput()
    }
    if(field.type==='password') eye.click()
  }
  assess(key)
}

function switchPanel(index){
  show(index)
  tabs[index].focus({preventScroll:true})
  tabs[index].scrollIntoView({block:'nearest'})
}
$('next').onclick=()=>switchPanel(1)
$('toMfa').onclick=()=>switchPanel(2)

const header='sample,status,seconds'
let report=[]
function clearReport(){
  report=[]
  $('warning').textContent=''
  $('empty').hidden=false
  $('chart').hidden=true
  $('summary').textContent=''
}
$('measurements').onreset=clearReport
$('measurements').oninput=clearReport

function measurement(key,status,seconds){
  if(!['found','stopped'].includes(status)) throw Error('Chọn kết quả cho mẫu '+key+'.')
  if(!/^\d{1,9}([.]\d{1,6})?$/.test(seconds) || Number(seconds)<=0){
    throw Error('Mẫu '+key+' cần thời gian lớn hơn 0, tối đa 9 chữ số trước dấu phẩy và 6 sau dấu phẩy.')
  }
  return {key,status,seconds:Number(seconds)}
}

function duration(seconds){
  return seconds.toLocaleString('vi-VN',{maximumFractionDigits:6})+' giây'
}

function conclusion(a,b){
  if(a.status==='stopped' && b.status==='stopped'){
    return 'Cả hai mẫu đều chưa được tìm thấy khi dừng. Chưa đủ dữ liệu để xếp hạng độ khó đoán.'
  }
  if(a.status!==b.status){
    const [found,other]=a.status==='found'?[a,b]:[b,a]
    return 'Đã tìm thấy '+found.key+' sau '+duration(found.seconds)+'. '+other.key+
      ' chưa được tìm thấy sau '+duration(other.seconds)+'. Không thể tính thời gian cần để tìm thấy '+other.key+'.'
  }
  if(a.seconds===b.seconds) return 'Hai mẫu được tìm thấy trong cùng khoảng thời gian ở độ chính xác đã ghi.'
  const [first,last]=a.seconds<b.seconds?[a,b]:[b,a]
  return 'Trong lần đo này, thời gian tìm thấy '+first.key+' ngắn hơn '+last.key+' một khoảng '+duration(last.seconds-first.seconds)+'.'
}

function display(results){
  report=results
  const max=Math.max(...results.map(row=>row.seconds))
  for(const row of results){
    const bar=$('bar'+row.key)
    const found=row.status==='found'
    const label=(found?'Đã tìm thấy · ':'Dừng sau ')+duration(row.seconds)
    $('label'+row.key).textContent=label
    bar.max=max
    bar.value=row.seconds
    bar.setAttribute('aria-valuetext',label)
    bar.classList.toggle('stopped',!found)
  }
  $('summary').textContent=conclusion(...results)
  $('empty').hidden=true
  $('chart').hidden=false
  $('warning').textContent=''
  $('report').scrollIntoView({block:'nearest'})
}

$('measurements').onsubmit=event=>{
  event.preventDefault()
  clearReport()
  try{
    display(samples.map(key=>measurement(key,$('outcome'+key).value,$('seconds'+key).value.trim().replace(',','.'))))
  }catch(error){
    $('warning').textContent=error.message
  }
}

$('load').onclick=()=>$('file').click()
$('file').onchange=async()=>{
  const file=$('file').files[0]
  if(!file) return
  $('file').value=''
  try{
    if(file.size>1024) throw Error('Chỉ nhập CSV tóm tắt hai mẫu (tối đa 1 KB).')
    const lines=(await file.text()).trim().split(/\r?\n/)
    if(lines.length!==3 || lines[0]!==header) throw Error('Kiểm tra tiêu đề CSV và hai dòng A, B.')
    const results=samples.map((key,i)=>{
      const fields=lines[i+1].split(',')
      if(fields.length!==3 || fields[0]!==key) throw Error('Sai định dạng dòng mẫu '+key+'.')
      return measurement(...fields)
    })
    for(const row of results){
      $('outcome'+row.key).value=row.status
      $('seconds'+row.key).value=row.seconds
    }
    display(results)
  }catch(error){
    clearReport()
    $('warning').textContent=error.message
  }
}

$('save').onclick=()=>{
  const rows=report.map(row=>[row.key,row.status,row.seconds].join(','))
  const url=URL.createObjectURL(new Blob([[header,...rows].join('\r\n')],{type:'text/csv'}))
  const link=document.createElement('a')
  link.href=url
  link.download='authlab-results.csv'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1000)
}
