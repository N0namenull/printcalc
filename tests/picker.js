import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import assert from 'node:assert/strict'

// Проверка состояния без браузера, сети и настоящих тайлов.
const elements={},events={},markers=[]
let line,edits=0
const document={
 getElementById(id){return elements[id]??={setAttribute(){}}},
 createElement(){return {}},head:{append(tag){tag.onload()}}
}
const L={
 map:()=>({setView(){return this},on(k,f){events[k]=f},invalidateSize(){},fitBounds(){}}),
 layerGroup:()=>({addTo(){return this},clearLayers(){markers.length=0;line=null}}),
 tileLayer:()=>({on(){return this},addTo(){}}),divIcon:opts=>opts,
 marker:p=>({addTo(){return this},on(k,f){markers.push({p,drag:f})}}),
 polyline:ps=>({addTo(){line=ps}})
}
const createPicker=runInNewContext(readFileSync(new URL('../frontend/map.js',import.meta.url),'utf8')+';createPicker',{document,L})
const picker=createPicker(()=>{edits++;picker.show(true)})
picker.show(true)
await new Promise(r=>setImmediate(r))
const pos=(lng,lat)=>({wrap:()=>({lng,lat})})
events.click({latlng:pos(37.59,55.77)})
assert(!picker.ready())
events.click({latlng:pos(37.65,55.76)})
assert(picker.ready())
const {from,to}=picker.values()
assert.equal(from.join(),'37.59,55.77')
picker.draw([from,to])
assert.equal(line.join(),'55.77,37.59,55.76,37.65')
elements.swap.onclick()
assert.equal(picker.values().from,to)
assert(!line)
markers[0].drag({target:{getLatLng:()=>pos(37.6,55.7)}})
assert.equal(picker.values().from.join(),'37.6,55.7')
elements.clear.onclick()
assert(!picker.ready())
picker.restore(from,to)
picker.show(true)
assert.equal(markers.length,2)
assert.equal(edits,5)
console.log('PASS picker')

const page=readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8')
const select=page.match(/<select id="zone">([\s\S]*?)<\/select>/)[1]
assert.deepEqual([...select.matchAll(/<option value="([^"]+)">/g)].map(m=>m[1]),['pickup','map'])
picker.show(false)
assert.equal(elements.picker.hidden,true)
picker.show(true)
assert.equal(elements.picker.hidden,false)
console.log('PASS delivery options')
