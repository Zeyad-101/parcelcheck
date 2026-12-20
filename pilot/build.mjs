import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
const path=file=>new URL(file,import.meta.url)
if(!process.argv.includes('--export-only')&&!existsSync(path('.env')))writeFileSync(path('.env'),['DB_PASSWORD','N8N_KEY','SHOP_KEY','META_KEY','COURIER_KEY','VERIFY_KEY'].map(k=>k+'='+randomBytes(32).toString('hex')).join('\n'),{flag:'wx',mode:0o600})
const nodes=[],connections={}
function add(name,type,version,x,y,parameters,notes){
 const node={id:'pc-'+nodes.length,name,type:'n8n-nodes-base.'+type,typeVersion:version,position:[x,y],parameters,notes}
 nodes.push(node)
 return node
}
const timer=add('Every 30 seconds','scheduleTrigger',1.2,0,140,{rule:{interval:[{field:'seconds',secondsInterval:30}]}})
const webhook=add('Process inbox','webhook',2,0,-100,{httpMethod:'POST',path:'parcelcheck-tick',responseMode:'lastNode',options:{}})
webhook.webhookId='57a338bd-db98-4fd7-a4bb-54fdd1ce5501'
const http=(name,route,x,sendBody=false)=>add(name,'httpRequest',4.2,x,0,{method:'POST',url:'http://adapter:8081/'+route,options:{timeout:15000},...(sendBody?{sendBody:true,specifyBody:'json',jsonBody:'={{ $json }}'}:{})})
const code=(name,file,x,why)=>add(name,'code',2,x,0,{jsCode:readFileSync(path(file),'utf8')},'Why Code: '+why)
const model=add('Interpret replies locally','httpRequest',4.2,720,0,{
 method:'POST',url:'http://ai:8090/classify',sendBody:true,specifyBody:'json',
 jsonBody:'={{ {texts: $json.events.filter(e => e.type === "reply" && e.text && !e.id).map(e => e.text)} }}',
 options:{timeout:6000}
},'Only free text goes to the isolated multilingual E5 service. No order records or phone fields.')
model.onError='continueRegularOutput'
const chain=[
 http('Read durable inbox','load',240),
 code('Normalize and classify','normalize.js',480,'Parse nested provider envelopes and classify multilingual replies.'),
 model,
 code('Validate intent','intent.js',960,'Apply conservative thresholds and reject unsafe text edits.'),
 code('Apply order rules','rules.js',1200,'Reduce chronological events across orders, contact preferences and revisions.'),
 http('Commit decisions and jobs','commit',1440,true),
 http('Deliver pending jobs','drain',1680)
]
function link(a,b){connections[a.name]={main:[[{node:b.name,type:'main',index:0}]]}}
link(timer,chain[0]);link(webhook,chain[0])
chain.slice(1).forEach((n,i)=>link(chain[i],n))
writeFileSync(path('workflow.json'),JSON.stringify({id:'ParcelCheckLive1',name:'ParcelCheck | Connected COD pilot',active:false,nodes,connections,settings:{executionOrder:'v1'}},null,2))