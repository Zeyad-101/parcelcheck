import './build.mjs'
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const raw=execFileSync('docker',['run','--rm','--network','none','-e','N8N_DIAGNOSTICS_ENABLED=false','-e','N8N_VERSION_NOTIFICATIONS_ENABLED=false','-v',resolve('workflow.json')+':/tmp/demo.json:ro','--entrypoint','sh',process.env.COD_IMAGE||'n8nio/n8n@sha256:9a233a6b05e1265c17b6969e4e8514529981cb2b9711c8b8e3d5be2b6b44eb03','-c','n8n import:workflow --input=/tmp/demo.json >&2 && n8n execute --id=CodDemoReplay001 --rawOutput'],{encoding:'utf8',maxBuffer:8000000})
const start=raw.search(/^\{\s*"(data|id|executionId|mode|finished|workflowId|status|createdAt)"/m)
if(start<0)throw Error(raw.slice(0,700))
const result=JSON.parse(raw.slice(start,raw.lastIndexOf('}')+1))
const data=result.data.resultData.runData['Operations report'][0].data.main[0]
const orders=data.map(item=>item.json).sort((a,b)=>a.id-b.id)
writeFileSync('orders.json',JSON.stringify(orders,null,2))
console.log(orders.length,'orders from n8n')