// One chronological simulation. Provider intents are fixtures, never model calls.
const copy={
 EG:['هودي أسود','أكد الأوردر','تعديل','إلغاء','ايوه بس غير المقاس لـ XL','لسه مستنيين تأكيدك','مش هكون موجود بكرة','التوصيل بكام؟','أوردر حضرتك هيوصل بكرة','تم التأكيد'],
 IN:['Black hoodie','Confirm','Edit','Cancel','Yes but switch to XL','Please confirm your order','Can we change the date?','What is the delivery fee?','Delivery is tomorrow','Confirmed'],
 ES:['Sudadera negra','Confirmar','Editar','Cancelar','Sí, pero cambia a XL','¿Confirmas tu pedido?','Mañana no puedo','¿Cuánto cuesta el envío?','Tu pedido llega mañana','Confirmado']
}
const orders=[], last=new Map(), blocked=new Set(), seen=new Set()
for(const {json:input} of $input.all()){
 const {events,...data}=input
 const o={...data,size:'L',revision:1,confirmed:false,bookings:[],messages:[],history:[],state:'Pending',reason:''}
 const [product,yes,edit,cancel,change,reminder,later,question,notice,done]=copy[o.market]
 const contact=o.store+'/'+o.phone
 let at=0, reminded=false, notified=false
 const log=label=>o.history.push({at,label})
 const say=(text,incoming=false)=>{if(incoming||!blocked.has(contact))o.messages.push({at,text,incoming})}
 const summary=()=>say([product+' × 1 · '+o.size,o.total+' '+o.currency,[yes,edit,cancel].join('   /   ')].join('\n'))
 const hold=reason=>{o.reason=reason;o.state='Review';log(reason)}
 log('Checkout received')
 if(blocked.has(contact)){o.state='Opted out';log('Contact suppressed')}
 else if(o.created-last.get(contact)<60)hold('Possible duplicate')
 else if(!o.reachable)hold('WhatsApp unavailable')
 else {summary();log('Summary sent · v1')}
 last.set(contact,o.created)
 for(const e of events){
  at=e.minute
  if(e.phone!==o.phone||e.order!==o.id||seen.has(e.key))continue
  seen.add(e.key)
  if(e.type==='stop'){
   say('STOP',true);blocked.add(contact);log('Messaging stopped')
   if(!o.confirmed){o.state='Opted out';o.reason=''}
   continue
  }
  if(o.confirmed){
   if(['delivered','refused'].includes(e.type)&&o.state==='Booked'){
    o.state=e.type==='refused'?'Refused':'Delivered';log(o.state)
   }else if(e.type==='notice'&&o.state==='Booked'&&!blocked.has(contact)&&!notified&&o.deliveryMinute===at+1440){notified=true;say(notice);log('Delivery reminder')}
   else log('No further booking')
   continue
  }
  if(blocked.has(contact)||o.state==='Review')continue
  if(['2h','6h'].includes(e.type)){
   if(o.state==='Cancelled')continue
   if(at>=360)hold('No reply after 6h')
   else if(at>=120&&!reminded){reminded=true;say(reminder);log('Reminder sent')}
   continue
  }
  if(o.state==='Cancelled'){say(question,true);hold('Reply after cancellation');continue}
  if(e.type==='edit'){
   say(change,true)
   if(e.fixture?.intent!=='edit'||!['S','M','L','XL'].includes(e.fixture.size)){hold('Check variant');continue}
   const before=o.size
   o.size=e.fixture.size;o.revision++
   log('Size '+before+' → '+o.size+' · v'+o.revision);summary();continue
  }
  if(e.revision!==o.revision){log('Stale button ignored');continue}
  if(e.type==='cancel'){
   o.cancelReason=e.cancelReason||'Unspecified'
   const reasons={EG:{'Changed mind':'غيرت رأيي',Price:'السعر'},ES:{'Changed mind':'Cambié de opinión',Price:'Precio'}}
   say(cancel+' · '+(reasons[o.market]?.[o.cancelReason]??o.cancelReason),true)
   o.state='Cancelled';log('Cancelled · '+o.cancelReason)
  }else if(e.type==='confirm'){
   say(yes,true)
   o.confirmed=true;log('Confirmed · v'+o.revision)
   if(!o.addressComplete){hold('Incomplete address');continue}
   say(done)
   o.bookings.push('SIM-'+o.id);o.state='Booked';log('Mock booking SIM-'+o.id)
  }else{
   say(e.type==='later'?later:question,true)
   hold(e.type==='later'?'Reschedule':'Customer question')
  }
 }
 o.route=o.reason?'Review':o.bookings.length?'Fulfillment':'Other'
 orders.push({json:o})
}
return orders