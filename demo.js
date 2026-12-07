import {createServer} from 'node:http'
import {app} from './server.js'
// Только для локальной проверки контракта. В Docker-образ этот файл не входит.
export function mock(){
 return createServer(async(req,res)=>{
  let raw=''
  for await(const chunk of req)raw+=chunk
  try{
   const {weightG,zone}=JSON.parse(raw)
   if(req.method!=='POST'||req.url!=='/rate'||!Number.isInteger(weightG)||weightG<1||!['city','region'].includes(zone))throw Error()
   res.writeHead(200,{'Content-Type':'application/json'})
   res.end(JSON.stringify({price:(zone==='city'?200:400)+Math.ceil(weightG/1000)*50}))
  }catch{res.writeHead(400);res.end('{}')}
 })
}
import {pathToFileURL} from 'node:url'
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 mock().listen(8081,'127.0.0.1')
 app('http://127.0.0.1:8081/rate').listen(8080,'127.0.0.1')
 console.log('Локальный стенд с имитацией доставки — http://127.0.0.1:8080')
}
