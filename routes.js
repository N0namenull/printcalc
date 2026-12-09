// Координаты записаны в порядке долгота, широта, принятом OSRM.
export const operator='https://routing.openstreetmap.de/routed-car'
export const origin='37.5895,55.7764'
export const stops={
  city:{name:'Москва, Курский вокзал',point:'37.6575,55.7576'},
  region:{name:'Химки, станция',point:'37.4491,55.8945'}
}
export function router(endpoint=operator,timeout=5500){
  const cache=new Map()
  // Один экземпляр сервиса, два заранее известных маршрута. Ограничиваем частоту вызовов.
  let next=0
  return async function rate(job){
    const stop=stops[job.zone]
    const key=job.zone
    const saved=cache.get(key)
    if(!saved || saved.until<=Date.now()){
      const wait=Math.max(0,next-Date.now())
      if(wait>2000)throw Error('Busy')
      next=Date.now()+wait+1100
      const getDistance=async()=>{
        if(wait)await new Promise(r=>setTimeout(r,wait))
        const url=endpoint.replace(/\/$/,'')+'/route/v1/driving/'+origin+';'+stop.point+'?overview=false&steps=false'
        const res=await fetch(url,{headers:{Accept:'application/json','User-Agent':'PrintCalc/2.0 (https://github.com/N0namenull/printcalc)'},redirect:'error',signal:AbortSignal.timeout(timeout)})
        if(!res.ok)throw Error('HTTP '+res.status)
        const json=await res.json()
        const distance=json.routes?.[0]?.distance
        if(json.code!=='Ok'||!Number.isFinite(distance)||distance<=0||distance>300000)throw Error('No route')
        return distance
      }
      const promise=getDistance().catch(err=>{cache.delete(key);throw err})
      cache.set(key,{promise,until:Date.now()+3600000})
    }
    const distanceM=await cache.get(key).promise
    const weightG=job.grams*job.quantity
    const distanceFee=Math.round(distanceM*18/10)/100
    const weightFee=Math.max(0,Math.ceil(weightG/1000)-1)*30
    return {shipping:Math.round((150+distanceFee+weightFee)*100)/100,source:'osrm',
      route:{destination:stop.name,distanceM,weightG,baseFee:150,distanceFee,weightFee}}
  }
}
