import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const run=Function('$input','$',readFileSync(new URL('intent.js',import.meta.url),'utf8'))
const cases=['no cambiar talla a XL','do not change size to M','عايز اغير المقاس XL ولا M','لا تغير المقاس S','switch to M and cancel','change size to L?','change size to M and address','change size to XL','عايز اغير المقاس XL','cambiar talla a S']
function check(predictions){
 const events=cases.map(text=>({type:'reply',text,action:'edit'}))
 return run({first:()=>({json:{predictions}})},()=>({first:()=>({json:{events}})}))[0].json.events
}
const forced=check(cases.map(()=>({intent:'edit',similarity:1,margin:0.5})))
assert.deepEqual(forced.map(e=>e.action),[...Array(7).fill('unknown'),'edit','edit','edit'])
assert.ok(check([]).every(e=>e.action==='unknown'))
assert.ok(check(cases.map(()=>({intent:'confirm',similarity:1,margin:1}))).every(e=>e.action==='unknown'))
console.log('Negation, ambiguity, missing model and false release checks passed')