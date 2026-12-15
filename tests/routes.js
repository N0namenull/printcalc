import {app} from '../server.js'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {writeFileSync} from 'node:fs'
delete process.env.DELIVERY_URL
const servers=[],log=[]
async function open(s){
 servers.push(s);s.listen(0,'127.0.0.1');await once(s,'listening')
 return 'http://127.0.0.1:'+s.address().port
}
const data={material:'PETG',grams:80,minutes:90,quantity:2,zone:'city'}
let count=0,mode='ok',last
try{
 process.env.OSRM_URL=await open(createServer((req,res)=>{
  count++;last=req.method+' '+req.url
  res.setHeader('content-type','application/json')
  if(mode==='timeout')return setTimeout(()=>res.end('{}'),400)
  if(mode==='down'){res.writeHead(503);return res.end('{}')}
  if(mode==='json')return res.end('{')
  if(mode==='blocked'){res.writeHead(400);return res.end('{"code":"NoSegment"}')}
  const geometry=mode==='broken'?null:{type:'LineString',coordinates:[[37.59,55.77],[37.65,55.76]]}
  const distance=mode==='invalid'?-1:req.url.includes('37.4491')?23150:8200
  res.end(JSON.stringify({code:mode==='missing'?'NoRoute':'Ok',routes:[{distance,geometry}]}))
 }))
 let url=await open(app())
 async function run(name,params,status,price){
  const before=count
  const body={...data,...params}
  const r=await fetch(url+'/api/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const result=await r.json()
  assert.equal(r.status,status)
  if(status===200)assert.equal(result.total,price)
  else assert(result.error&&!('total' in result))
  log.push({name,body,upstream:before===count?null:last,status,result})
  console.log('PASS',name,r.status,price??'')
  return result
 }
 await run('Самовывоз',{zone:'pickup'},200,600)
 await run('Нулевая масса',{grams:0},400)
 await run('Произвольная зона',{zone:'other'},400)
 assert.equal(count,0)
 const city=await run('Москва',{},200,897.6)
 assert.equal(last,'GET /route/v1/driving/37.5895,55.7764;37.6575,55.7576?overview=false&steps=false')
 assert.equal(city.route.distanceM,8200)
 assert.equal(city.shipping,297.6)
 await run('Ровно 1 кг',{grams:500},200,2157.6)
 await run('Масса 1002 г',{grams:501},200,2190.6)
 assert.equal(count,1)
 await run('Химки',{zone:'region'},200,1166.7)
 assert(last.includes('37.4491,55.8945'))
 for(mode of ['missing','invalid','json','down','timeout']){
  url=await open(app(undefined,mode==='timeout'?60:1000))
  await run('OSRM '+mode,{},502)
 }
 mode='ok'
 url=await open(app())
 await run('Восстановление связи',{},200,897.6)
 const cors=await fetch(url+'/api/quote',{method:'OPTIONS',headers:{Origin:'https://example.netlify.app','Access-Control-Request-Method':'POST'}})
 assert.equal(cors.status,204);assert.equal(cors.headers.get('access-control-allow-origin'),'*')
 console.log('PASS CORS 204')
 const pair={zone:'map',from:[37.59,55.77],to:[37.65,55.76]}
 const before=count
 for(const [name,change] of [
  ['Без точки Б',{to:undefined}],['Совпадение',{to:pair.from}],['Строка',{from:['37',55]}],
  ['Широта',{to:[37,91]}],['Долгота',{to:[181,55]}],['Лишняя координата',{from:[1,2,3]}],
  ['Координаты при самовывозе',{zone:'pickup'}]
 ])await run(name,{...pair,...change},400)
 assert.equal(count,before)
 url=await open(app())
 const result=await run('Карта А-Б',pair,200,897.6)
 assert(last.includes('37.590000,55.770000;37.650000,55.760000?overview=simplified&geometries=geojson'))
 assert.deepEqual(result.route.line,[pair.from,pair.to])
 assert.deepEqual(result.route.from,pair.from)
 await run('Карта, изменение массы',{...pair,grams:501},200,2190.6)
 assert.equal(count,before+1)
 await run('Карта Б-А',{...pair,from:pair.to,to:pair.from},200,897.6)
 assert(last.includes('37.650000,55.760000;37.590000,55.770000'))
 assert.equal(count,before+2)
 for(const [scenario,status] of [['blocked',422],['broken',502]]){
  mode=scenario
  url=await open(app())
  await run('Карта '+scenario,pair,status)
 }
 writeFileSync(new URL('./route-results.json',import.meta.url),JSON.stringify({environment:'Local HTTP fixture, not live OSRM',log},null,2))
}finally{for(const s of servers){s.close();s.closeAllConnections()}}
