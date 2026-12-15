// Координаты записаны в порядке долгота, широта, принятом OSRM.
export const operator='https://routing.openstreetmap.de/routed-car'
export const origin='37.5895,55.7764'
export const stops={
  city:{name:'Москва, Курский вокзал',point:'37.6575,55.7576'},
  region:{name:'Химки, станция',point:'37.4491,55.8945'}
}
export function router(endpoint=operator,timeout=5500){
  const cache=new Map()
  // Один экземпляр сервиса, общая очередь маршрутов. Ограничиваем частоту вызовов.
  let next=0
  return async function rate(job){
    const custom=job.zone==='map'
    const format=p=>p.map(n=>n.toFixed(6)).join(',')
    const start=custom?format(job.from):origin
    const stop=custom?{point:format(job.to),name:'Точка Б'}:stops[job.zone]
    const key=custom?start+';'+stop.point:job.zone
    const saved=cache.get(key)
    if(!saved || saved.until<=Date.now()){
      const wait=Math.max(0,next-Date.now())
      if(wait>2000)throw Error('Busy')
      next=Date.now()+wait+1100
      const getDistance=async()=>{
        if(wait)await new Promise(r=>setTimeout(r,wait))
        const options=custom?'overview=simplified&geometries=geojson&radiuses=500;500':'overview=false'
        const url=endpoint.replace(/\/$/,'')+'/route/v1/driving/'+start+';'+stop.point+'?'+options+'&steps=false'
        const res=await fetch(url,{headers:{Accept:'application/json','User-Agent':'PrintCalc/2.1 (https://github.com/N0namenull/printcalc)'},redirect:'error',signal:AbortSignal.timeout(timeout)})
        if(custom&&res.status===400&&['NoRoute','NoSegment'].includes((await res.json()).code))throw Error('No route')
        if(!res.ok)throw Error('HTTP '+res.status)
        const json=await res.json()
        const distance=json.routes?.[0]?.distance
        if(custom&&(['NoRoute','NoSegment'].includes(json.code)||distance===0||distance>300000))throw Error('No route')
        if(json.code!=='Ok'||!Number.isFinite(distance)||distance<=0||distance>300000)throw Error('Invalid response')
        if(!custom)return {distance}
        const line=json.routes[0].geometry?.coordinates
        if(!Array.isArray(line)||line.length<2||line.length>10000||!line.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=90))throw Error('Invalid geometry')
        return {distance,line}
      }
      const promise=getDistance().catch(err=>{cache.delete(key);throw err})
      if(cache.size>=128)cache.delete(cache.keys().next().value)
      cache.set(key,{promise,until:Date.now()+3600000})
    }
    const {distance:distanceM,line}=await cache.get(key).promise
    const weightG=job.grams*job.quantity
    const distanceFee=Math.round(distanceM*18/10)/100
    const weightFee=Math.max(0,Math.ceil(weightG/1000)-1)*30
    return {shipping:Math.round((150+distanceFee+weightFee)*100)/100,source:'osrm',
      route:{...(custom?{line,from:job.from,to:job.to}:{}),destination:stop.name,distanceM,weightG,baseFee:150,distanceFee,weightFee}}
  }
}
