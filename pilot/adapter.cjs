const http=require('node:http'),fs=require('node:fs'),crypto=require('node:crypto')
const {Pool}=require('/usr/local/lib/node_modules/n8n/node_modules/pg')
const env=process.env
const pool=new Pool({user:'postgres',database:'postgres',host:'db',password:env.DB_PASSWORD})
async function transaction(fn){
 const db=await pool.connect()
 try{
  await db.query('BEGIN')
  const result=await fn(db)
  await db.query('COMMIT')
  return result
 }catch(err){await db.query('ROLLBACK');throw err}
 finally{db.release()}
}
function check(ok,status=400){if(!ok)throw Object.assign(Error('invalid request'),{status})}
function verify(raw,secret,signature,encoding){
 const digest=crypto.createHmac('sha256',secret).update(raw).digest(encoding)
 const expected=Buffer.from(encoding==='hex'?'sha256='+digest:digest)
 const input=Buffer.from(signature||'')
 check(input.length===expected.length&&crypto.timingSafeEqual(input,expected),401)
}
async function accept(source,headers,raw){
 check(['meta','shopify','courier'].includes(source),404)
 if(source==='shopify'){
  verify(raw,env.SHOP_KEY,headers['x-shopify-hmac-sha256'],'base64')
  check(headers['x-shopify-shop-domain']==='parcelcheck-demo.myshopify.com'&&headers['x-shopify-topic']==='orders/create')
 }else verify(raw,source==='meta'?env.META_KEY:env.COURIER_KEY,headers['x-hub-signature-256'],'hex')
 const body=JSON.parse(raw)
 check(body&&typeof body==='object'&&!Array.isArray(body))
 if(source==='meta'){
  check(Array.isArray(body.entry)&&body.entry.every(e=>Array.isArray(e?.changes)&&e.changes.every(c=>{
   const msgs=c?.value?.messages??[]
   return Array.isArray(msgs)&&msgs.every(m=>typeof m?.id==='string'&&typeof m.from==='string')
  })))
 }
 if(source==='shopify')check((!body.shipping_address||[body.shipping_address.city,body.shipping_address.address1].every(x=>x==null||typeof x==='string'))&&/^\d{1,15}$/.test(String(body.id))&&Array.isArray(body.line_items)&&body.line_items.every(i=>i&&typeof i.sku==='string'))
 if(source==='courier')check(/^\d{1,15}$/.test(String(body.order))&&['delivered','refused'].includes(body.status))
 const key=crypto.createHash('sha256').update(raw).digest('hex')
 const r=await pool.query('INSERT INTO inbox(source,external_id,body) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING',[source,key,body])
 return {accepted:true,duplicate:!r.rowCount}
}
async function load(db){
 const [head]=(await db.query('SELECT * FROM ledger FOR SHARE')).rows
 const rows=(await db.query('SELECT seq,source,body FROM inbox WHERE NOT processed ORDER BY seq LIMIT 100')).rows
 return {...head,now:Date.now(),rows,ids:rows.map(r=>r.seq)}
}
async function commit(db,{state,ids,version,jobs}){
 const updated=await db.query('UPDATE ledger SET version=version+1,state=$1 WHERE version=$2',[state,version])
 if(!updated.rowCount)return {conflict:true}
 await db.query('UPDATE inbox SET processed=true WHERE seq=ANY($1::bigint[])',[ids])
 for(const job of jobs)await db.query('INSERT INTO outbox(key,payload) VALUES ($1,$2) ON CONFLICT DO NOTHING',[job.key,job])
 return {processed:ids.length}
}
// A separate transaction models a carrier accepting a booking before the client sees a timeout.
async function provider(job){
 const payload=job.kind==='book'?{order:job.id,status:'booked',ref:'PC-'+job.id,due:Date.now()+2*86400000}:job
 const key=job.kind==='book'?'booking:'+job.id:job.key
 const r=await pool.query('INSERT INTO receipts(key,payload) VALUES ($1,$2) ON CONFLICT DO NOTHING',[key,payload])
 if(job.kind==='book'&&r.rowCount)return null
 return (await pool.query('SELECT payload FROM receipts WHERE key=$1',[key])).rows[0].payload
}
async function drain(db){
 const state=(await db.query('SELECT state FROM ledger FOR SHARE')).rows[0].state
 const rows=(await db.query("SELECT * FROM outbox WHERE status IN ('pending','uncertain') ORDER BY key LIMIT 100 FOR UPDATE SKIP LOCKED")).rows
 for(const row of rows){
  const job=row.payload,o=state.orders[job.id]
  let status='superseded'
  if(job.revision===o.revision&&(job.kind==='book'||(!state.blocked[job.phone]&&o.state===(job.kind==='notice'?'Booked':'Pending')))){
   const receipt=await provider(job)
   status=receipt?'sent':'uncertain'
   if(job.kind==='book'&&receipt)await db.query("INSERT INTO inbox(source,external_id,body) VALUES ('receipt',$1,$2) ON CONFLICT DO NOTHING",[job.key,receipt])
  }
  await db.query('UPDATE outbox SET status=$1,attempts=attempts+1 WHERE key=$2',[status,job.key])
 }
 return {checked:rows.length}
}
async function report(){
 const {orders={}}=(await pool.query('SELECT state FROM ledger')).rows[0].state
 const jobs=(await pool.query('SELECT key,status,attempts,payload FROM outbox ORDER BY key')).rows
 const receipts=(await pool.query('SELECT key,payload FROM receipts ORDER BY created')).rows
 return {orders,jobs,receipts}
}
// Local-only simulator. Never enable this route on a public callback host.
async function simulate(req,raw){
 check(req.headers.origin==='http://127.0.0.1:5687'&&req.headers['content-type']==='application/json',403)
 const {id,action,text,revision,addressLine,qty,size}=JSON.parse(raw)
 const ready=await fetch('http://n8n:5678/healthz/readiness',{signal:AbortSignal.timeout(2500)}).catch(()=>null)
 check(ready?.ok,503)
 const {orders}=await report()
 let source,body,headers={},target=id
 if(action==='new'){
  const index=Array.from({length:100},(_,i)=>(i+50)%100).find(i=>!orders[71000+i])
  check(index!==undefined,409)
  target=String(71000+index)
  source='shopify'
  body={id:Number(target),payment_gateway_names:['COD'],currency:'EGP',total_price:'650.00',
   shipping_address:{first_name:['Salma','Karim','Youssef','Hana'][index%4],phone:'+120255501'+String(index).padStart(2,'0'),city:'Cairo',country_code:'EG',address1:'17 Demo Avenue, Apt 4'},
   line_items:[{sku:'HOOD-BLK',variant_title:'L',quantity:1}]}
  headers={'x-shopify-shop-domain':'parcelcheck-demo.myshopify.com','x-shopify-topic':'orders/create'}
 }else{
  check(/^71\d{3}$/.test(id)&&orders[id],404)
  const o=orders[id]
  if(action==='resolve'){
   check(o.state==='Review'&&o.valid&&o.revision===revision,409)
   check(typeof addressLine==='string'&&addressLine.trim().length>=6&&addressLine.length<=120&&['S','M','L','XL'].includes(size)&&[1,2,3].includes(qty))
   source='agent';body={id,revision,addressLine,qty,size}
  }else{
  check(o.state==='Pending'&&o.revision===revision,409)
  check(['text','confirm','cancel'].includes(action))
  if(action==='text')check(typeof text==='string'&&text.trim()&&text.length<=200)
  source='meta'
  const m={from:o.phone,id:'wamid.'+crypto.randomUUID(),...(action==='text'?{text:{body:text}}:{interactive:{button_reply:{id:action+':'+id+':'+revision}}})}
  body={entry:[{changes:[{value:{metadata:{phone_number_id:'900001'},messages:[m]}}]}]}
  }
 }
 const bytes=Buffer.from(JSON.stringify(body))
 if(source==='meta')headers['x-hub-signature-256']='sha256='+crypto.createHmac('sha256',env.META_KEY).update(bytes).digest('hex')
 else headers['x-shopify-hmac-sha256']=crypto.createHmac('sha256',env.SHOP_KEY).update(bytes).digest('base64')
 if(source==='agent'){
  await pool.query("INSERT INTO inbox(source,external_id,body) VALUES ('agent',$1,$2) ON CONFLICT DO NOTHING",[id+':'+revision,body])
 }else await accept(source,headers,bytes)
 for(let i=0;i<(action==='confirm'?3:1);i++){
  const r=await fetch('http://n8n:5678/webhook/parcelcheck-tick',{method:'POST',signal:AbortSignal.timeout(10000)})
  if(!r.ok)throw Error('Workflow unavailable')
  await r.text()
 }
 return {id:target}
}
function server(port,internal){
 http.createServer(async(req,res)=>{
  res.setHeader('X-Frame-Options','DENY')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','no-store')
  res.setHeader('Content-Type','application/json')
  try{
   const url=new URL(req.url,'http://localhost'),route=url.pathname.slice(1)
   if(!internal&&req.method==='GET'){
    if(route==='meta'){
     check(url.searchParams.get('hub.mode')==='subscribe'&&url.searchParams.get('hub.verify_token')===env.VERIFY_KEY,403)
     res.setHeader('Content-Type','text/plain')
     return res.end(url.searchParams.get('hub.challenge')||'')
    }
    if(route==='report')return res.end(JSON.stringify(await report()))
    check(!route,404)
    res.setHeader('Content-Type','text/html; charset=utf-8')
    return res.end(fs.readFileSync('/pilot/desk.html'))
   }
   check(req.method==='POST',405)
   let size=0,parts=[]
   for await(const part of req){size+=part.length;check(size<=(internal?8388608:131072),413);parts.push(part)}
   const raw=Buffer.concat(parts)
   if(!internal&&route==='simulate')return res.end(JSON.stringify(await simulate(req,raw)))
   if(!internal)return res.end(JSON.stringify(await accept(route,req.headers,raw)))
   const fn={load,commit,drain}[route]
   check([load,commit,drain].includes(fn),404)
   res.end(JSON.stringify(await transaction(db=>fn(db,raw.length?JSON.parse(raw):{}))))
  }catch(err){
   res.statusCode=err.status|| (err instanceof SyntaxError?400:500)
   if(res.statusCode===500)console.error(err.code||err.name)
   res.end('{"error":"Request failed"}')
  }
 }).listen(port,'0.0.0.0')
}
pool.query(fs.readFileSync('/pilot/schema.sql','utf8')).then(()=>{server(8081,true);server(8080,false)})