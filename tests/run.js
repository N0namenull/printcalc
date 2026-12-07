import {app} from '../server.js'
import {mock} from '../demo.js'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {once} from 'node:events'
import {spec} from '../docs.js'
const servers=[]
async function start(s){
 servers.push(s);s.listen(0,'127.0.0.1');await once(s,'listening')
 return 'http://127.0.0.1:'+s.address().port
}
const testData={material:'PETG',grams:80,minutes:90,quantity:2,zone:'pickup'}
const city={...testData,zone:'city'}
const base={plastic:240,machine:360,subtotal:600,shipping:0,source:'pickup',total:600,currency:'RUB'}
const invalid={error:'Проверьте материал, массу, время, тираж и способ получения.'}
const error={error:'Сервис доставки не ответил или вернул неверный тариф. Повторите запрос или выберите самовывоз.'}
const q='/api/quote',m='/api/materials',json='application/json'
const cases=[
 ['Тарифы','GET',m,null,200,[{id:'PLA',rubKg:1200},{id:'PETG',rubKg:1500},{id:'ABS-GF',rubKg:2400}]],
 ['Самовывоз','POST',q,testData,200,base],
 ['Минимальная партия','POST',q,{material:'PLA',grams:1,minutes:1,quantity:1,zone:'pickup'},200,{plastic:1.2,machine:2,subtotal:3.2,shipping:0,source:'pickup',total:3.2,currency:'RUB'}],
 ['Нулевая масса','POST',q,{...testData,grams:0},400,invalid],
 ['Дробный тираж','POST',q,{...testData,quantity:1.5},400,invalid],
 ['Неизвестный пластик','POST',q,{...testData,material:'XXX'},400,invalid],
 ['Повреждённый JSON','POST',q,'{"grams":',400,{error:'Некорректный JSON.'}],
 ['Неверный формат','POST',q,testData,415,{error:'Нужен application/json.'},'text/plain'],
 ['Неизвестный маршрут','GET','/api/absent',null,404,{error:'Маршрут не найден.'}],
 ['Неверный метод','GET',q,null,405,{error:'Метод не поддерживается.'}]
]
const items=cases.map(([name,method,path,data,status,expected,mime=json],i)=>({
 name:String(i+1).padStart(2,'0')+' '+name,
 request:{method,url:'{{baseUrl}}'+path,header:data?[{key:'Content-Type',value:mime}]:[],...(data?{body:{mode:'raw',raw:typeof data==='string'?data:JSON.stringify(data,null,2)}}:{})},
 event:[{listen:'test',script:{type:'text/javascript',exec:[
 'pm.test("HTTP '+status+'", () => pm.response.to.have.status('+status+'));',
 'pm.test("Содержимое JSON", () => pm.expect(pm.response.json()).to.eql('+JSON.stringify(expected)+'));',
 'pm.test("Меньше 3000 мс", () => pm.expect(pm.response.responseTime).to.be.below(3000));']}}]
}))
const save=(name,data)=>writeFileSync(new URL(name,import.meta.url),JSON.stringify(data,null,2)+'\n')
save('PrintCalc.postman_collection.json',{info:{name:'PrintCalc • Практическая работа 4',schema:'https://schema.getpostman.com/json/collection/v2.1.0/collection.json'},variable:[{key:'baseUrl',value:'http://127.0.0.1:8080'}],item:items})
save('openapi.json',spec)
const log=[]
try{
 const api=await start(app(await start(mock())+'/rate'))
 const off=await start(app(''))
 const bad=await start(app(await start(createServer((req,res)=>res.end('{"price":-1}')))))
 const slow=await start(app(await start(createServer((req,res)=>setTimeout(()=>res.end('{}'),300))),60))
 const down=await start(app(await start(createServer((req,res)=>{res.writeHead(503);res.end()}))))
 const all=[...cases,
 ['Город, тестовый тариф','POST',q,city,200,{...base,shipping:250,source:'partner',total:850}],
 ['Область, 1200 г','POST',q,{...city,zone:'region',grams:600},200,{...base,plastic:1800,subtotal:2160,shipping:500,source:'partner',total:2660}],
 ['Нет настройки','POST',q,city,503,{error:'Служба доставки не настроена. Доступен самовывоз.'},json,off],
 ['Отрицательная цена','POST',q,city,502,error,json,bad],
 ['Тайм-аут 60 мс','POST',q,city,502,error,json,slow],
 ['Партнёр вернул 503','POST',q,city,502,error,json,down]]
 for(const [name,method,path,data,status,expected,mime=json,host=api] of all){
  const start=performance.now()
  const response=await fetch(host+path,{method,headers:{'Content-Type':mime},body:data===null?undefined:typeof data==='string'?data:JSON.stringify(data)})
  const actual=await response.json()
  const ms=+(performance.now()-start).toFixed(1)
  assert.equal(response.status,status);assert.deepEqual(actual,expected);assert(ms<3000)
  log.push({name,method,path,data,mime,status,expected,actualStatus:response.status,actual,ms})
  console.log('PASS',name,response.status,ms+' ms')
 }
 for(const row of items){
  const r=row.request
  const res=await fetch(r.url.replace('{{baseUrl}}',api),{method:r.method,body:r.body?.raw,headers:Object.fromEntries(r.header.map(h=>[h.key,h.value]))})
  const obj=await res.json()
  const pm={test:(name,fn)=>fn(),response:{to:{have:{status:n=>assert.equal(res.status,n)}},json:()=>obj,responseTime:0},expect:v=>({to:{eql:x=>assert.deepEqual(v,x),be:{below:x=>assert(v<x)}}})}
  for(const line of row.event[0].script.exec) Function('pm',line)(pm)
 }
 console.log('Collection scripts checked in Node.js, not Postman')
 const specActual=await (await fetch(api+'/openapi.json')).json()
 assert.deepEqual(specActual,spec)
 assert((await (await fetch(api+'/swagger')).text()).includes('SwaggerUIBundle'))
 save('local-results.json',log)
}finally{for(const s of servers){s.close();s.closeAllConnections()}}
