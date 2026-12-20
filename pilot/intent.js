const batch=$('Normalize and classify').first().json
const predictions=$input.first().json.predictions||[]
let index=0
for(const e of batch.events){
 if(e.type!=='reply'||!e.text||e.id)continue
 const p=predictions[index++]
 if(e.action==='stop')continue
 if(!p||!Number.isFinite(p.similarity)||!Number.isFinite(p.margin)){
  e.action='unknown'
  continue
 }
 e.ai=p
 const s=e.text.normalize('NFKC').toLowerCase().replace(/[أإآ]/g,'ا').replace(/ـ/g,'')
 const sizes=s.match(/\b(xl|l|m|s)\b/g)||[]
 const unsafe=/مش|لا |بلاش|متغير|ما تغير|الغ|عنوان|كمية|ولا |سعر|ميعاد|[?؟]|\p{N}|\b(no|not|never|dont|don['’]t|cancel|cancelar|address|dirección|or|and|but|quantity|price|sin|ni|pero)\b/iu.test(s)
 const explicit=/مقاس|مقاسي|حجم|\b(size|switch|talla|cambia)\b/iu.test(s)
 if(p.intent==='edit'&&!unsafe&&explicit&&sizes.length===1&&p.similarity>=0.86&&p.margin>=0.012){
  e.action='edit'
  e.size=sizes[0].toUpperCase()
 }else if(p.similarity>=0.86&&p.margin>=0.008){
  e.action=({later:'later',address:'address',question:'question',cancel:'cancelRequest'})[p.intent]||'unknown'
 }else e.action='unknown'
}
return [{json:batch}]