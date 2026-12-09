import {app} from '../server.js'
import {once} from 'node:events'
import assert from 'node:assert/strict'
let server
try{
 let base=process.argv[2]?.replace(/\/$/,'')
 if(!base){
  server=app().listen(0,'127.0.0.1')
  await once(server,'listening')
  base='http://127.0.0.1:'+server.address().port
 }
 const catalog=await fetch(base+'/api/materials',{signal:AbortSignal.timeout(15000)})
 assert.equal(catalog.status,200)
 console.log('GET',base,await catalog.json())
 for(const zone of ['pickup','city']){
  const body={material:'PETG',grams:80,minutes:90,quantity:2,zone}
  const r=await fetch(base+'/api/quote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:AbortSignal.timeout(15000)})
  const result=await r.json()
  console.log('POST',body,'HTTP',r.status,JSON.stringify(result))
  assert.equal(r.status,200);assert.equal(result.subtotal,600)
  if(zone==='pickup'){assert.equal(result.total,600);continue}
  assert.equal(result.source,'osrm')
  assert(result.route.distanceM>0)
  assert.equal(result.route.weightG,160)
  assert.equal(Math.round(result.total*100),75000+Math.round(result.route.distanceM*1.8))
 }
}finally{server?.close()}
