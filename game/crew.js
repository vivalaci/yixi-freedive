// 同屏两席共享游戏时钟；无网络、账号或好友接口。
const o=require('./ocean')
const buddyActions=['buddy','accept','assist','surface']
const leadActions=['kick','move','explore','invite','cancel','return','photo']
function seat(key){return buddyActions.includes(key)?'buddy':'lead'}
function apply(s,event){
  const {role,key,seq}=event
  if(!s.pair||s.paused||s.phase==='end'||!Number.isSafeInteger(seq))return false
  if(!(role==='buddy'?buddyActions:role==='lead'?leadActions:[]).includes(key))return false
  if(seq!==s.sequence[role]+1)return false
  s.sequence[role]=seq
  if(key==='surface'){
    if(s.phase==='dive')o.action(s,'return')
  }else if(key==='assist'){
    if(s.phase==='home')o.action(s,'buddy')
  }else if(key==='explore'&&o.caveHere(s)){
    o.action(s,'invite')
  }else if(key!=='buddy'||s.phase==='dive')o.action(s,key)
  return true
}
function input(s,key){
  if(!s.pair)return o.action(s,key)
  const role=seat(key)
  apply(s,{role,key,seq:s.sequence[role]+1})
}
module.exports={apply,input}
