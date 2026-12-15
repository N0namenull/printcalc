const $=id=>document.getElementById(id)
const base=window.API_BASE.replace(/\/$/,'')
$('docs').href=base+'/swagger'
const rub=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
let current,historyList=[],version=0
try{historyList=JSON.parse(localStorage.getItem('quotes-v1')||'[]')}catch{}
const picker=createPicker(reset)
function reset(){
 const custom=$('zone').value==='map'
 picker.show(custom)
 $('routeInfo').hidden=!custom
 $('routeInfo').textContent=custom?'150 ₽ за подачу и 18 ₽/км. Сверх 1 кг еще 30 ₽ за каждый начатый килограмм. При расчете координаты передаются в OSRM.':''
 version++;current=null;$('save').hidden=true;$('error').textContent='';$('trace').hidden=true
 $('quote').textContent='Нажмите «Рассчитать стоимость», чтобы обновить смету.'
 $('submit').disabled=!$('material').value||(custom&&!picker.ready())
}
// В старых сметах вместо координат хранился код пункта выдачи.
function restoreRoute(data){
 const to={city:[37.6575,55.7576],region:[37.4491,55.8945]}[data.zone]
 return to?{...data,zone:'map',from:[37.5895,55.7764],to}:data
}
function renderHistory(){
 $('history').textContent=historyList.length?'':'Смет пока нет. Они хранятся только в этом браузере.'
 for(const entry of historyList){
  const data=restoreRoute(entry.data),result=entry.result
  const btn=document.createElement('button')
  btn.textContent=(data.zone==='map'?'А → Б · ':'')+data.material+' · '+data.grams+' г × '+data.quantity+' · '+rub(result.total)
  btn.onclick=()=>{for(const k of ['material','grams','minutes','quantity','zone'])$(k).value=data[k]
    if(data.zone==='map')picker.restore(data.from,data.to)
    reset();$('form').requestSubmit()}
  $('history').append(btn)
 }
}
$('form').oninput=reset
$('form').addEventListener('invalid',()=>{reset();$('quote').textContent='';$('error').textContent='Проверьте значения полей. Масса, время и тираж должны быть положительными целыми числами.'},true)
$('save').onclick=()=>{
 if(!current)return
 try{const next=[current,...historyList].slice(0,10);localStorage.setItem('quotes-v1',JSON.stringify(next));historyList=next;renderHistory();$('save').hidden=true}
 catch{$('error').textContent='Браузер запретил сохранение.'}
}
$('form').onsubmit=async e=>{
 e.preventDefault();reset();const id=version
 const data={material:$('material').value,grams:+$('grams').value,minutes:+$('minutes').value,quantity:+$('quantity').value,zone:$('zone').value}
 if(data.zone==='map'){
  if(!picker.ready())return
  Object.assign(data,picker.values())
 }
 $('submit').disabled=true;$('quote').textContent='Выполняется расчет…'
 try{
  const r=await fetch(base+'/api/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(9000)})
  const result=await r.json()
  if(id!==version)return
  $('trace').hidden=false
  document.querySelector('pre').textContent='POST /api/quote\n'+JSON.stringify(data)+'\nHTTP '+r.status+'\n'+JSON.stringify(result,null,2)
  $('quote').textContent=''
  if(!r.ok){$('error').textContent='HTTP '+r.status+' · '+result.error;return}
  for(const [name,key] of [['Пластик','plastic'],['Работа принтера','machine'],['Печать партии','subtotal'],['Доставка','shipping'],['Итого','total']]){
   const row=document.createElement('div');row.className='row '+(key==='total'?'total':'')
   row.textContent=name;const n=document.createElement('span');n.textContent=rub(result[key]);row.append(n);$('quote').append(row)
  }
  const note=document.createElement('small')
  note.textContent=data.grams*data.quantity+' г · '+data.minutes*data.quantity+' мин · '+(result.source==='partner'?'Тариф получен по HTTP':'Самовывоз')
  if(result.route){
   const t=result.route
   if(data.zone==='map')picker.draw(t.line)
   note.textContent=t.destination+' · '+t.weightG+' г'
   const route=document.createElement('div')
   route.className='route'
   route.textContent='OSRM · '+(t.distanceM/1000).toLocaleString('ru-RU',{maximumFractionDigits:4})+' км. Подача '+rub(t.baseFee)+', путь '+rub(t.distanceFee)+', доплата за вес '+rub(t.weightFee)+'.'
   $('quote').append(route)
  }
  $('quote').append(note);current={data,result};$('save').hidden=false
 }catch{if(id===version){$('quote').textContent='';$('error').textContent='Нет ответа от API. Проверьте соединение и повторите запрос.'}}
 finally{if(id===version)$('submit').disabled=false}
}
async function load(){
 try{
  const r=await fetch(base+'/api/materials',{signal:AbortSignal.timeout(9000)})
  if(!r.ok)throw Error()
  for(const m of await r.json())$('material').add(new Option(m.id+' · '+rub(m.rubKg)+'/кг',m.id))
  $('material').value='PETG';reset();renderHistory()
 }catch{$('error').textContent='Не удалось загрузить тарифы. Проверьте адрес API и обновите страницу.'}
}
load()
