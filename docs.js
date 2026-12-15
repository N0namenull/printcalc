import {materials} from './domain.js'
const json=schema=>({'application/json':{schema}})
const object=properties=>({type:'object',additionalProperties:false,required:Object.keys(properties),properties})
const int=(maximum,example,description)=>({type:'integer',minimum:1,maximum,example,description})
const money=(example,description)=>({type:'number',minimum:0,example,description})
const input=object({
 material:{type:'string',enum:materials.map(m=>m.id),example:'PETG'},
 grams:int(5000,80,'Масса одной детали с поддержками, г'),
 minutes:int(10080,90,'Время печати одной детали, мин'),
 quantity:int(100,2,'Количество одинаковых деталей'),
 zone:{type:'string',enum:['pickup','city','region'],example:'pickup',description:'pickup: самовывоз, city: Курский вокзал, region: станция Химки'}
})
const point={type:'array',minItems:2,maxItems:2,items:{type:'number',minimum:-180,maximum:180},description:'[долгота, широта], широта от -85 до 85 градусов'}
const mapInput=object({...input.properties,zone:{type:'string',enum:['map']},from:point,to:point})
const sample={material:'PETG',grams:80,minutes:90,quantity:2}
const requests={'application/json':{schema:{oneOf:[input,mapInput]},examples:{
 pickup:{summary:'Самовывоз',value:{...sample,zone:'pickup'}},
 map:{summary:'Две точки на карте',value:{...sample,zone:'map',from:[37.5895,55.7764],to:[37.6575,55.7576]}}
}}}
const output=object({plastic:money(240,'Материал'),machine:money(360,'Машинное время'),subtotal:money(600,'Печать партии'),shipping:money(0,'Доставка'),source:{type:'string',enum:['pickup','partner','osrm']},total:money(600,'К оплате'),currency:{type:'string',enum:['RUB']}})
output.properties.route={...object({
 destination:{type:'string',example:'Москва, Курский вокзал'},
 distanceM:{type:'number',example:8200,description:'Длина маршрута OSRM в метрах'},
 weightG:{type:'integer',example:160},baseFee:money(150,'Подача'),distanceFee:money(147.6,'Пробег'),weightFee:money(0,'Сверх первого килограмма')
}),description:'Только при расчете по маршруту OSRM'}
Object.assign(output.properties.route.properties,{from:point,to:point,line:{type:'array',items:point,description:'Линия пути для zone=map, пары [долгота, широта]'}})
const err=description=>({description,content:json(object({error:{type:'string',example:description}}))})
export const spec={openapi:'3.0.3',info:{title:'PrintCalc • Расчет 3D-печати',version:'2.1.0',description:'Все суммы в рублях. Тариф оборудования 2 ₽/мин. Доставка рассчитывается на всю партию.'},paths:{
 '/api/materials':{get:{summary:'Получить тарифы материалов',operationId:'getMaterials',responses:{200:{description:'Цена за килограмм',content:json({type:'array',items:object({id:{type:'string'},rubKg:{type:'number'}}),example:materials})},405:err('Метод не поддерживается.')}}},
 '/api/quote':{post:{summary:'Рассчитать стоимость партии',operationId:'quote',requestBody:{required:true,content:requests},responses:{200:{description:'Смета в рублях',content:json(output)},400:err('Проверьте материал, массу, время, тираж и способ получения.'),405:err('Метод не поддерживается.'),413:err('Тело запроса больше 16 КиБ.'),415:err('Нужен application/json.'),422:err('Нет подходящего маршрута до 300 км.'),502:err('Не удалось получить маршрут OSRM. Проверьте соединение или выберите самовывоз.'),503:err('Служба доставки не настроена. Доступен самовывоз.')}}}
}}
export const swagger=`<!doctype html><html lang="ru"><meta charset="utf-8"><title>PrintCalc • Swagger UI</title>
<link rel="stylesheet" href="/assets/swagger-ui.css">
<div id="swagger-ui">Загрузка Swagger UI… Если страница не открылась, выполните npm install и обновите вкладку. <a href="/openapi.json">Спецификация OpenAPI</a></div>
<script src="/assets/swagger-ui-bundle.js"></script>
<script>if(window.SwaggerUIBundle) SwaggerUIBundle({url:'/openapi.json',dom_id:'#swagger-ui',validatorUrl:null,deepLinking:true,defaultModelsExpandDepth:-1})</script></html>`
