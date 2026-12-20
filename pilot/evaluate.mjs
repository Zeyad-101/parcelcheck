import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const graph=JSON.parse(readFileSync(new URL('workflow.json',import.meta.url)))
const code=name=>graph.nodes.find(n=>n.name===name).parameters.jsCode
for(const [name,file] of [['Normalize and classify','normalize.js'],['Apply order rules','rules.js']]){
 assert.equal(code(name).replaceAll('\r',''),readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r',''))
}
const classify=Function('$input',code('Normalize and classify'))
const examples=[
 ['عايز اغير المقاس XL','edit'],['ايوه بس غير المقاس لـ XL','edit'],['change size to M','edit'],['cambiar talla a L','edit'],
 ['مش هكون موجود بكرة','later'],['Mañana no puedo','later'],['another day please','later'],
 ['متبعتليش','stop'],['STOP','stop'],['baja','stop'],['yes','unknown'],['confirm','unknown'],['الغاء الطلب','unknown'],
 ['cancel please','unknown'],['no cambiar talla a XL','unknown'],['L or XL','unknown'],['غير المقاس XL ولا L','unknown']
]
const messages=examples.map(([body],i)=>({from:'12025550101',id:'test'+i,text:{body}}))
const rows=[{source:'meta',body:{entry:[{changes:[{value:{metadata:{phone_number_id:'900001'},messages}}]}]}}]
const events=classify({first:()=>({json:{rows}})})[0].json.events
assert.equal(events.length,examples.length)
for(const [i,[body,expected]] of examples.entries())assert.equal(events[i].action,expected,body)
console.log(examples.length,'synthetic intent checks passed. These include training phrases.')