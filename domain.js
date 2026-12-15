import {router} from './routes.js'
export const materials = [
  {id:'PLA',rubKg:1200},{id:'PETG',rubKg:1500},{id:'ABS-GF',rubKg:2400}
]
export class Problem extends Error {
  constructor(code,message){super(message);this.code=code}
}
export class PrintJob {
  constructor(data){
    const {material,grams,minutes,quantity,zone}=data??{}
    const m=materials.find(x=>x.id===material)
    const valid=(n,max)=>Number.isInteger(n)&&n>0&&n<=max
    if(!m||!valid(grams,5000)||!valid(minutes,10080)||!valid(quantity,100)||
      !['pickup','city','region','map'].includes(zone)||Object.keys(data).some(k=>!['material','grams','minutes','quantity','zone'].includes(k)&&!(zone==='map'&&['from','to'].includes(k))))
      throw new Problem(400,'Проверьте материал, массу, время, тираж и способ получения.')
    if(zone==='map'){
      const point=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85
      if(!point(data.from)||!point(data.to)||data.from.every((v,i)=>v===data.to[i]))
        throw new Problem(400,'Выберите две разные точки на карте. Порядок координат: долгота, широта.')
      this.from=data.from
      this.to=data.to
    }
    Object.assign(this,{material:m,grams,minutes,quantity,zone})
  }
  subtotal(){
    const plastic=Math.round(this.grams*this.quantity*this.material.rubKg/10)/100
    const machine=this.minutes*this.quantity*2
    return {plastic,machine,subtotal:Math.round((plastic+machine)*100)/100}
  }
}
export class Delivery {
  constructor(url,timeout){
    this.url=url
    this.timeout=timeout??5500
    this.route=router(process.env.OSRM_URL||undefined,this.timeout)
  }
  async cost(job){
    if(job.zone==='pickup')return {shipping:0,source:'pickup'}
    if(this.url===undefined||job.zone==='map'){
      try{return await this.route(job)}
      catch(err){
        if(err.message==='No route')throw new Problem(422,'Выберите разные точки у дорог на расстоянии до 300 км по маршруту.')
        throw new Problem(502,'Не удалось получить маршрут OSRM. Проверьте соединение или выберите самовывоз.')}
    }
    if(!this.url)throw new Problem(503,'Служба доставки не настроена. Доступен самовывоз.')
    try {
      const response=await fetch(this.url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(this.timeout),
        headers:{'Content-Type':'application/json'},body:JSON.stringify({weightG:job.grams*job.quantity,zone:job.zone})})
      if(!response.ok)throw Error()
      const {price}=await response.json()
      if(!Number.isFinite(price)||price<0||price>1e7)throw Error()
      return {shipping:Math.round(price*100)/100,source:'partner'}
    } catch {throw new Problem(502,'Сервис доставки не ответил или вернул неверный тариф. Повторите запрос или выберите самовывоз.')}
  }
}
export class Calculator {
  constructor(delivery){this.delivery=delivery}
  async quote(data){
    const job=new PrintJob(data)
    const costs=job.subtotal()
    const delivery=await this.delivery.cost(job)
    return {...costs,...delivery,total:Math.round((costs.subtotal+delivery.shipping)*100)/100,currency:'RUB'}
  }
}
