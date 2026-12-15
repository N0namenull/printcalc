// В API храним долготу первой. Для Leaflet меняем порядок при отображении.
function createPicker(onEdit){
 const el=id=>document.getElementById(id)
 const latLng=([lon,lat])=>[lat,lon]
 const ids=['a','b']
 let points=[null,null],active=0,map,layer,line,loading=false,fit=false
 const ready=()=>points.every(Boolean)&&points[0].some((n,i)=>n!==points[1][i])
 function update(){
  ids.forEach((id,i)=>{
   const button=el(id)
   button.setAttribute('aria-pressed',String(i===active))
   button.textContent=(i?'Б · ':'А · ')+(points[i]?latLng(points[i]).map(n=>n.toFixed(5)).join(', '):i?'Куда':'Откуда')
  })
  el('swap').disabled=!ready()
  el('hint').textContent=ready()?'Перетащите метку или выберите А или Б для замены.':
   points.every(Boolean)?'Точки совпадают. Переместите одну из них.':active?'Укажите на карте точку Б.':'Укажите на карте точку А.'
 }
 function place(i,pos){
  const ll=pos.wrap()
  if(Math.abs(ll.lat)>85){el('hint').textContent='Выберите точку между 85° ю. ш. и 85° с. ш.';paint();return}
  points[i]=[ll.lng,ll.lat].map(n=>+n.toFixed(6))
  active=points[1-i]?i:1-i
  onEdit()
 }
 function paint(){
  if(!map)return
  map.invalidateSize()
  layer.clearLayers()
  points.forEach((p,i)=>{
   if(!p)return
   const icon=L.divIcon({className:'pin'+(i?' end':''),html:i?'Б':'А',iconSize:[32,32]})
   L.marker(latLng(p),{icon,draggable:true,title:i?'Куда':'Откуда'}).addTo(layer)
    .on('dragend',e=>place(i,e.target.getLatLng()))
  })
  if(line)L.polyline(line.map(latLng),{color:'#73349b',weight:5,opacity:.88,interactive:false}).addTo(layer)
  if(fit&&ready()){
   map.fitBounds([...points,...(line||[])].map(latLng),{padding:[26,26],maxZoom:16,animate:false})
   fit=false
  }
 }
 function init(){
  map=L.map('map',{doubleClickZoom:false,minZoom:3,maxZoom:19}).setView([55.762,37.619],11)
  layer=L.layerGroup().addTo(map)
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
   maxZoom:19,attribution:'<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>'
  }).on('tileerror',()=>{el('warning').textContent='Не все участки карты загрузились. Проверьте соединение.'}).addTo(map)
  map.on('click',e=>place(active,e.latlng))
  paint()
 }
 function load(){
  if(loading)return
  loading=true
  el('warning').textContent='Загрузка карты…'
  const css=document.createElement('link'),js=document.createElement('script')
  const root='https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.'
  css.rel='stylesheet';css.href=root+'css';js.src=root+'js'
  const loaded=tag=>new Promise((resolve,reject)=>{
   tag.onload=resolve;tag.onerror=reject;document.head.append(tag)
  })
  Promise.all([loaded(css),loaded(js)]).then(()=>{el('warning').textContent='';init()})
   .catch(()=>{loading=false;el('warning').textContent='Не удалось открыть карту. Повторите выбор способа получения или выберите готовый маршрут.'})
 }
 ids.forEach((id,i)=>el(id).onclick=()=>{active=i;update()})
 el('clear').onclick=()=>{points=[null,null];active=0;fit=false;onEdit()}
 el('swap').onclick=()=>{points.reverse();onEdit()}
 return {
  ready,
  show(enabled){
   el('picker').hidden=!enabled
   line=null
   if(enabled){update();if(map)paint();else load()}
  },
  values:()=>({from:points[0],to:points[1]}),
  restore(a,b){points=[a,b];active=0;fit=true},
  draw(coords){line=coords;fit=true;paint()}
 }
}
