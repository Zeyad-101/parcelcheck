// Synthetic events. Minutes from checkout stand in for the scheduler.
const markets = [
 ['EG','EGP',650,'Mariam','Cairo'],
 ['IN','INR',1499,'Aarav','Mumbai'],
 ['ES','EUR',39,'Lucía','Madrid']
]
const scenarios = {
 1042:['edit','old','confirm','confirm','repeat','notice','notice'],
 1043:['2h','2h','6h'],1044:['confirm'],1045:['stop','6h'],
 1046:['cancel','question'],1047:[],1048:[],1049:['later'],1050:[],
 1051:['question'],1052:['6h'],1053:['edit'],1054:['cancel'],
 1055:['cancel'],1056:['confirm','refused'],1057:['confirm','refused'],
 1058:['confirm','notice'],1059:['2h'],1060:['cancel'],1061:['edit','confirm','delivered']
}
return Array.from({length:50},(_,i)=>{
 const id=1042+i
 const [market,currency,total,name,city]=markets[id===1050?0:i%3]
 const phone='demo-'+({1047:1044,1050:1045}[id]??id)
 const actions=scenarios[id]??['confirm','delivered']
 return {json:{id,market,currency,total,name,city,phone,store:market+'-fashion',
  deliveryMinute:id===1042?2880:null,created:id===1050?90:i,reachable:id!==1048,addressComplete:id!==1044,
  events:actions.map((type,j)=>({
   key:id+'-'+(type==='repeat'?2:j),type:type==='repeat'?'confirm':type,
   minute:({'2h':120,'6h':360,notice:1440,delivered:2880,refused:2880})[type]??j+1,
   phone,order:id,revision:type==='old'?1:actions.includes('edit')?2:1,
   cancelReason:type==='cancel'?({1046:'Changed mind',1054:'Changed mind',1055:'Price',1060:'Changed mind'})[id]:null,
   fixture:type==='edit'?{intent:'edit',size:'XL'}:null
  }))}}
})