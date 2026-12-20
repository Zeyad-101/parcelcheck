import {readFileSync} from 'node:fs'
import {parseEnv} from 'node:util'
import {createHmac,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const env=parseEnv(readFileSync(new URL('.env',import.meta.url),'utf8'))
const base='http://127.0.0.1:5687/'
const report=()=>fetch(base+'report').then(r=>r.json())
async function tick(){
 const r=await fetch('http://127.0.0.1:5686/webhook/parcelcheck-tick',{method:'POST'})
 const result=await r.json()
 assert.equal(r.status,200,JSON.stringify(result))
 assert.ok(Number.isInteger(result.checked),JSON.stringify(result))
}
async function post(source,data,bad=false){
 const body=JSON.stringify(data)
 const shop=source==='shopify'
 const key=shop?env.SHOP_KEY:source==='meta'?env.META_KEY:env.COURIER_KEY
 const digest=createHmac('sha256',key).update(body+(bad?'x':'')).digest(shop?'base64':'hex')
 const headers=shop?{'x-shopify-hmac-sha256':digest,'x-shopify-shop-domain':'parcelcheck-demo.myshopify.com','x-shopify-topic':'orders/create'}:{'x-hub-signature-256':'sha256='+digest}
 const r=await fetch(base+source,{method:'POST',headers:{...headers,'content-type':'application/json'},body})
 assert.equal(r.status,bad?401:200)
 return r.json()
}
const phone=i=>'120255501'+String(i).padStart(2,'0')
const sample=[
 ['Mariam','Cairo','EG','EGP',650],['Aarav','Mumbai','IN','INR',1499],
 ['Lucía','Madrid','ES','EUR',39],['Omar','Giza','EG','EGP',650],
 ['Diego','Barcelona','ES','EUR',39],['Priya','Delhi','IN','INR',1499],
 ['Nour','Alexandria','EG','EGP',650],['Elena','Valencia','ES','EUR',39]
]
const start=Number(process.argv[2]||42)
assert.ok(Number.isInteger(start)&&start>=0&&start<=92)
const id=i=>String(71000+start+i)
const from=i=>phone(start+i)
function checkout(i){
 const [first_name,city,country_code,currency,price]=sample[i]
 return {id:Number(id(i)),payment_gateway_names:['Cash on Delivery (COD)'],currency,total_price:price.toFixed(2),
 shipping_address:{first_name,phone:'+'+from(i),city,country_code,address1:i===2?'':'14 Sample Street, Unit 3'},
 line_items:[{sku:'HOOD-BLK',variant_title:'L',quantity:1}]}
}
function message(i,value,button=false){
 const m={id:'wamid.'+randomUUID(),from:from(i),...(button?{interactive:{button_reply:{id:value}}}:{text:{body:value}})}
 return {entry:[{changes:[{value:{metadata:{phone_number_id:'900001'},messages:[m]}}]}]}
}
const send=(i,s,button=false)=>post('meta',message(i,s,button))
const click=(i,action='confirm',v=1)=>send(i,[action,id(i),v].join(':'),true)
await post('shopify',checkout(0),true)
await post('meta',message(0,'STOP'),true)
assert.ok(!(await report()).orders[id(0)],'Use an unused block of 8 numbers, e.g. node pilot/demo.mjs 52')
for(const i of sample.keys())await post('shopify',checkout(i))
assert.ok((await post('shopify',checkout(0))).duplicate)
await tick()
assert.equal((await report()).orders[id(0)].state,'Pending')
await send(0,'ايوه بس غير المقاس لـ XL')
await send(1,'confirm:'+id(0)+':2',true)
await click(0)
await tick()
const updated=(await report()).orders[id(0)]
assert.equal(updated.size,'XL')
assert.equal(updated.confirmed,false)
await Promise.all([click(0,'confirm',2),click(0,'confirm',2),click(2),click(3,'cancel'),send(4,'Mañana no puedo'),send(5,'STOP'),click(6),click(7)])
await Promise.all([tick(),tick()])
await tick()
await tick()
const result=await report()
const order=i=>result.orders[id(i)]
assert.equal(order(0).state,'Booked')
assert.equal(order(2).state,'Review')
assert.equal(order(2).confirmed,true)
assert.equal(order(3).state,'Cancelled')
assert.equal(order(4).reason,'Reschedule')
assert.equal(order(5).state,'Opted out')
assert.equal(result.receipts.filter(r=>r.key==='booking:'+id(0)).length,1)
assert.equal(result.jobs.find(j=>j.key==='book:'+id(0)+':2').attempts,2)
for(const i of [6,7])await post('courier',{order:id(i),ref:'PC-'+id(i),status:i===6?'delivered':'refused'})
await tick()
const final=await report()
assert.equal(final.orders[id(6)].state,'Delivered')
assert.equal(final.orders[id(7)].state,'Refused')
console.table(sample.map((s,i)=>({id:id(i),name:s[0],state:final.orders[id(i)].state})))
console.log('Signed callbacks, duplicate delivery, stale click, concurrent release and booking recovery passed')