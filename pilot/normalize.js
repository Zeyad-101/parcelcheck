const batch=$input.first().json
const events=[]
const clean=s=>String(s).normalize('NFKC').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ـ/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
// Character trigram nearest-neighbor classifier trained on synthetic examples.
const training={
 edit:['ايوه بس غير المقاس ل xl','عايز اغير المقاس xl','غير المقاس xl','change size to xl','switch to xl','cambiar talla a xl','cambia a xl'],
 later:['مش هكون موجود بكرة','غير ميعاد التوصيل','reschedule delivery','another day please','mañana no puedo','cambiar fecha'],
 cancel:['الغاء الطلب','cancel please','cancelar pedido'],
 question:['التوصيل بكام','how much is delivery','cuánto cuesta el envío']
}
const grams=s=>new Set([...('  '+s)].map((_,i)=>('  '+s+'  ').slice(i,i+3)))
const samples=Object.entries(training).flatMap(([intent,rows])=>rows.map(row=>[intent,grams(clean(row))]))
function classify(text){
 const s=clean(text)
 if(/^(stop|unsubscribe|baja|متبعتليش|ماتبعتليش|ما تبعتليش)( |$)/.test(s))return {action:'stop'}
 const size=s.match(/\b(xl|l|m|s)\b/g)||[]
 const query=grams(s.replace(/\b(xl|l|m|s)\b/g,'xl'))
 let best=0,action='unknown'
 for(const [intent,set] of samples){
  const score=2*[...query].filter(x=>set.has(x)).length/(query.size+set.size)
  if(score>best){best=score;action=intent}
 }
 if(best<0.57||action==='cancel'||(action==='edit'&&(size.length!==1||/مش|لا |don t|not |no |cancel|الغاء|[0-9]/.test(s))))action='unknown'
 return {action,size:size[0]?.toUpperCase(),score:Math.round(best*100)}
}
for(const row of batch.rows){
 const b=row.body
 if(row.source==='agent'){
  events.push({type:'agent',id:b.id,revision:b.revision,qty:b.qty,size:b.size,addressLine:b.addressLine})
 }else if(row.source==='shopify'){
  if(!Array.isArray(b.payment_gateway_names)||!b.payment_gateway_names.some(x=>/^(cash on delivery( \(cod\))?|cod)$/i.test(x)))continue
  const a=b.shipping_address||{}, item=b.line_items?.[0]||{}
  const phone=String(a.phone||b.phone||'').replace(/[^\d]/g,'')
  const market=a.country_code
  const price={EG:650,IN:1499,ES:39}[market]
  const valid=b.line_items?.length===1&&item.sku==='HOOD-BLK'&&['S','M','L','XL'].includes(item.variant_title)&&
    Number.isInteger(item.quantity)&&item.quantity>0&&item.quantity<=3&&Number(b.total_price)===price*item.quantity&&
    b.currency===({EG:'EGP',IN:'INR',ES:'EUR'})[market]&&/^120255501\d\d$/.test(phone)&&!b.cancelled_at
  if(/^\d{1,15}$/.test(String(b.id)))events.push({type:'order',id:String(b.id),phone,market,valid,address:Boolean(a.city?.trim?.()&&a.address1?.trim?.()?.length>=6),city:a.city,name:a.first_name,size:item.variant_title,qty:item.quantity,total:Number(b.total_price)})
 }else if(row.source==='meta'){
  for(const entry of b.entry||[])for(const c of entry.changes||[]){
   if(c.value?.metadata?.phone_number_id!=='900001')continue
   for(const m of c.value.messages||[]){
    const token=m.interactive?.button_reply?.id||m.button?.payload||''
    const match=/^(confirm|cancel|edit):(\d{1,15}):(\d+)$/.exec(token)
    const text=String(m.text?.body||'').slice(0,300)
    events.push({type:'reply',phone:m.from,messageId:m.id,text,...(match?{action:match[1],id:match[2],revision:Number(match[3])}:classify(text))})
   }
  }
 }else if(row.source==='courier'||row.source==='receipt')events.push({type:'shipping',id:String(b.order),ref:b.ref,status:b.status,due:b.due})
}
return [{json:{...batch,rows:undefined,events}}]