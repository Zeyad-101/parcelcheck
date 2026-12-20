const {state,version,ids,events,now}=$input.first().json
const {orders={},blocked={},seen={}}=state
const jobs=[],hour=3600000
function log(o,label){o.history.push({at:now,label})}
function hold(o,reason){o.state='Review';o.reason=reason;log(o,reason)}
function queue(o,kind){
 const key=[kind,o.id,o.revision].join(':')
 if(kind!=='book'&&blocked[o.phone])return
 const lang=o.market==='EG'?0:o.market==='ES'?2:1
 const words={
  summary:['أكد طلبك','Confirm your order','Confirma tu pedido'],
  reminder:['مستنيين تأكيدك','Please confirm','Confirma por favor'],
  notice:['طلبك هيوصل بكرة','Delivery tomorrow','Entrega mañana'],
  book:['حجز شحنة','Book shipment','Reservar envío']
 }
 const currency={EG:'EGP',ES:'EUR',IN:'INR'}[o.market]
 const text=words[kind][lang]+' #'+o.id+' · '+o.size+' × '+o.qty+' · '+o.total+' '+currency+(o.addressLine?' · '+o.addressLine:'')
 const buttons=['summary','reminder'].includes(kind)?['confirm','edit','cancel'].map(a=>a+':'+o.id+':'+o.revision):[]
 jobs.push({key,kind,id:o.id,phone:o.phone,revision:o.revision,text,buttons,size:o.size,qty:o.qty,total:o.total,currency})
 log(o,'Queued '+kind+' v'+o.revision)
}
for(const e of events){
 if(e.type==='order'){
  if(orders[e.id])continue
  const duplicate=Object.values(orders).some(o=>o.phone===e.phone&&now-o.created<hour)
  const o=orders[e.id]={...e,revision:1,created:now,waiting:now,history:[],state:'Pending',confirmed:false}
  log(o,'Checkout received')
  if(blocked[o.phone])o.state='Opted out'
  else if(!o.valid)hold(o,'Check catalog, quote or phone')
  else if(duplicate)hold(o,'Possible duplicate')
  else queue(o,'summary')
  continue
 }
 if(e.type==='agent'){
  const o=orders[e.id]
  if(!o||o.state!=='Review'||!o.valid||blocked[o.phone]||o.revision!==e.revision)continue
  const line=String(e.addressLine||'').trim()
  if(!['S','M','L','XL'].includes(e.size)||![1,2,3].includes(e.qty)||line.length<6||line.length>120)continue
  o.everConfirmed=Boolean(o.everConfirmed||o.confirmed)
  o.address=true;o.addressLine=line;o.size=e.size;o.qty=e.qty
  o.total=({EG:650,ES:39,IN:1499})[o.market]*e.qty
  o.reason='';o.state='Pending';o.revision++;o.confirmed=false;o.reminded=false;o.waiting=now
  log(o,'Agent updated address and quote · customer confirmation required')
  queue(o,'summary')
  continue
 }
 if(e.type==='shipping'){
  const o=orders[e.id]
  if(!o||e.ref!=='PC-'+o.id)continue
  if(o.state==='Booking'&&e.status==='booked'){
   o.state='Booked';o.ref=e.ref;o.due=e.due;log(o,'Booked '+o.ref)
  }else if(o.state==='Booked'&&['delivered','refused'].includes(e.status)){
   o.state=e.status==='delivered'?'Delivered':'Refused';log(o,o.state)
  }
  continue
 }
 if(e.type!=='reply'||!/^120255501\d\d$/.test(e.phone))continue
 if(e.messageId){
  const key='msg:'+e.messageId
  if(seen[key])continue
  seen[key]=true
 }
 const matches=Object.values(orders).filter(o=>o.phone===e.phone)
 if(e.action==='stop'){
  blocked[e.phone]=true
  for(const o of matches){
   if(['Pending','Review'].includes(o.state))o.state='Opted out'
   log(o,'Messaging disabled')
  }
  continue
 }
 if(blocked[e.phone])continue
 const pending=matches.filter(o=>o.state==='Pending'||o.state==='Review')
 const o=e.id?orders[e.id]:pending.length===1?pending[0]:matches.length===1?matches[0]:null
 if(!o){if(!e.id)for(const item of pending)hold(item,'Ambiguous order');continue}
 if(o.phone!==e.phone)continue
 if(o.state==='Cancelled'){hold(o,'Reply after cancellation');continue}
 if(o.state!=='Pending')continue
 if(e.revision!==undefined&&e.revision!==o.revision){log(o,'Stale button ignored');continue}
 if(e.ai)log(o,'E5 · '+e.ai.intent+' · similarity '+e.ai.similarity)
 if(e.text)log(o,'Reply · '+e.text+' ('+e.action+')')
 if(e.action==='edit'&&['S','M','L','XL'].includes(e.size)){
  o.size=e.size;o.revision++;o.waiting=now;o.reminded=false
  queue(o,'summary')
 }else if(e.action==='edit'&&!e.text)hold(o,'Edit requested')
 else if(e.action==='cancel'&&e.id){
  o.state='Cancelled';o.cancelReason='Customer button';log(o,'Cancelled')
 }else if(e.action==='confirm'&&e.revision===o.revision&&e.id){
  o.everConfirmed=true;o.confirmed=true;log(o,'Confirmed v'+o.revision)
  if(!o.address)hold(o,'Incomplete address')
  else {o.state='Booking';queue(o,'book')}
 }else hold(o,({later:'Reschedule',address:'Address change',question:'Customer question',cancelRequest:'Cancellation request'})[e.action]||'Needs clarification')
}
for(const o of Object.values(orders)){
 if(o.state==='Pending'){
  if(now-o.waiting>=6*hour)hold(o,'No reply after 6h')
  else if(now-o.waiting>=2*hour&&!o.reminded){o.reminded=true;queue(o,'reminder')}
 }
 if(o.state==='Booked'&&o.due>now&&!o.notified&&!blocked[o.phone]){
  const zone={EG:'Africa/Cairo',ES:'Europe/Madrid',IN:'Asia/Kolkata'}[o.market]
  const day=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:zone})
  const tomorrow=new Date(day(now)+'T12:00:00Z')
  tomorrow.setUTCDate(tomorrow.getUTCDate()+1)
  if(day(o.due)===tomorrow.toISOString().slice(0,10)){queue(o,'notice');o.notified=true}
 }
}
const eligible=jobs.filter(j=>{
 const o=orders[j.id]
 if(j.kind==='book')return o.state==='Booking'
 return !blocked[j.phone]&&o.revision===j.revision&&o.state===(j.kind==='notice'?'Booked':'Pending')
})
return [{json:{state:{orders,blocked,seen},version,ids,jobs:eligible}}]