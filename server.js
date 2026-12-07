import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {Calculator,Delivery,Problem,materials} from './domain.js'
import {spec,swagger} from './docs.js'
export function app(url=process.env.DELIVERY_URL,timeout){
 const calculator=new Calculator(new Delivery(url,timeout))
 return createServer(async(req,res)=>{
  const path=req.url.split('?')[0]
  const send=(status,value,type='application/json')=>{
   res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Access-Control-Allow-Origin':'*',
     'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Cache-Control':'no-store'})
   res.end(type==='application/json'?JSON.stringify(value):value)
  }
  try {
   if(req.method==='OPTIONS')return send(204,'','text/plain')
   if(req.method==='GET'){
    if(['/assets/swagger-ui.css','/assets/swagger-ui-bundle.js'].includes(path)){
     const file=path.slice(8)
     try{return send(200,await readFile(new URL('./node_modules/swagger-ui-dist/'+file,import.meta.url)),file.endsWith('.js')?'text/javascript':'text/css')}
     catch{return send(404,{error:'Установите swagger-ui-dist командой npm install.'})}
    }
    if(path==='/api/materials')return send(200,materials)
    if(path==='/openapi.json')return send(200,spec)
    if(['/swagger','/swagger/'].includes(path))return send(200,swagger,'text/html')
    if(['/','/index.html','/config.js','/style.css','/app.js'].includes(path)){
     const name=path==='/'?'/index.html':path
     return send(200,await readFile(new URL('./frontend'+name,import.meta.url)),name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html')
    }
   }
   if(path==='/api/quote'&&req.method==='POST'){
    if(req.headers['content-type']?.split(';')[0].trim().toLowerCase()!=='application/json')throw new Problem(415,'Нужен application/json.')
    const chunks=[];let size=0
    for await(const chunk of req){if((size+=chunk.length)>16384)throw new Problem(413,'Тело запроса больше 16 КиБ.'); chunks.push(chunk)}
    let data
    try{data=JSON.parse(Buffer.concat(chunks).toString())}catch{throw new Problem(400,'Некорректный JSON.')}
    return send(200,await calculator.quote(data))
   }
   if(['/api/materials','/api/quote'].includes(path)){
     res.setHeader('Allow',path==='/api/quote'?'POST, OPTIONS':'GET, OPTIONS')
     throw new Problem(405,'Метод не поддерживается.')
   }
   throw new Problem(404,'Маршрут не найден.')
  }catch(e){if(e instanceof Problem)send(e.code,{error:e.message});else send(500,{error:'Внутренняя ошибка.'})}
 })
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)app().listen(Number(process.env.PORT||8080),process.env.HOST||'127.0.0.1')
