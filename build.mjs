import {readFileSync,writeFileSync} from 'node:fs'
const nodes=[],connections={}
function add(name,type,version,x,y,parameters={},notes=''){
 nodes.push({id:'cod-'+nodes.length,name,type:'n8n-nodes-base.'+type,typeVersion:version,position:[x,y],parameters,notes})
 return name
}
function wire(a,b,out=0,index=0){
 const links=connections[a]??={main:[]}
 links.main[out]=[{node:b,type:'main',index}]
}
const code=(name,file,x,why)=>add(name,'code',2,x,0,{jsCode:readFileSync('nodes/'+file+'.js','utf8')},'Why Code: '+why)
const start=add('Run offline demo','manualTrigger',1,0,0)
const seed=code('50 demo checkouts','seed',230,'Generate nested event sequences with a virtual clock.')
const replay=code('Replay customer events','replay',470,'Fold ordered events across revisions, contacts and booking state.')
const route=add('Route by decision','switch',3.2,720,0,{mode:'expression',numberOutputs:3,output:"={{ ['Fulfillment','Review','Other'].indexOf($json.route) }}"})
wire(start,seed);wire(seed,replay);wire(replay,route)
const merge=add('Operations report','merge',3.2,1220,0,{mode:'append',numberInputs:3})
;['Mock fulfillment','Agent queue','Pending or closed'].forEach((name,i)=>{
 const branch=add(name,'noOp',1,960,(i-1)*200)
 wire(route,branch,i);wire(branch,merge,0,i)
})
writeFileSync('workflow.json',JSON.stringify({name:'COD Desk | Offline replay',id:'CodDemoReplay001',active:false,nodes,connections,settings:{executionOrder:'v1'}},null,2))