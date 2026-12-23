const test=require('node:test')
const a=require('node:assert/strict')
const o=require('../game/ocean')
const act=o.action
const book=()=>({photos:[],items:[]})
function until(s,fn){
  for(let i=0;i<200*120;i++){
    if(fn())return
    o.step(s,1/120)
  }
  a.fail('航程超时 '+s.phase)
}
function finish(s){until(s,()=>s.phase==='end')}
test('五层与标准航程、跃鲸快门',()=>{
  a.deepEqual([0,20,40,60,100].map(o.zone),[0,1,2,3,4])
  const s=o.begin()
  until(s,()=>s.phase==='breach')
  act(s,'photo');finish(s)
  a.equal(s.shots[0].name,'巨鲸跃浪')
  a.ok(s.t>=120&&s.t<=180)
  console.log('标准秒数',s.t.toFixed(2))
})
test('不同随机流、早返保留、停留耗尽不落册',()=>{
  const s=o.begin(false,()=>0),q=o.begin(false,()=>.99)
  a.notDeepEqual(s.fish,q.fish);a.notEqual(s.cave,q.cave)
  until(s,()=>s.depth>=25)
  act(s,'explore');act(s,'photo');act(s,'return');finish(s)
  let b=o.collect(book(),s)
  a.equal(b.items.length,1);a.equal(o.collect(b,s).items.length,1)
  act(q,'photo');act(q,'move');finish(q)
  a.equal(q.lost,true);a.equal(o.collect(b,q),b)
})
test('静候、打断、搭乘与追逐错失',()=>{
  for(const chase of [true,false]){
    const s=o.begin()
    until(s,()=>o.whaleHere(s))
    act(s,'move');until(s,()=>s.trust>.25)
    act(s,'move');a.equal(s.trust,0)
    if(chase){act(s,'kick');a.ok(!o.whaleHere(s));continue}
    act(s,'move');until(s,()=>s.riding)
    until(s,()=>s.secret==='鲸歌庭')
    act(s,'photo');act(s,'return');finish(s)
    a.ok(!s.lost);a.equal(s.shots[0].secret,'鲸歌庭')
  }
})
test('同屏稍等、共同探洞、护送与双人纪念',()=>{
  const s=o.begin(true)
  act(s,'buddy');o.step(s,.1);a.equal(s.depth,0)
  act(s,'buddy');until(s,()=>o.caveHere(s))
  act(s,'explore');a.equal(s.secret,'双星湾')
  act(s,'return');const before=o.reserve(s)
  act(s,'buddy');a.ok(o.reserve(s)>before);finish(s)
  a.equal(o.collect(book(),s).photos[0].name,'双人纪念')
})
test('模拟 Canvas 菜单、暂停、摄影、返航、缓存、图鉴和卡片',()=>{
  let saved
  global.wx={getStorageSync:()=>null,setStorageSync:(k,value)=>{saved=value}}
  const ui=require('../game/voyage')
  const labels=[]
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillText:t=>labels.push(t)},
    {get:(obj,k)=>obj[k]||((...args)=>args.forEach(x=>{if(typeof x==='number')a.ok(Number.isFinite(x),k)}))})
  const v={h:844,pad:0,top:60,bottom:810,center:435,sprite:{width:216,height:216,getContext:()=>ctx}}
  function draw(){labels.length=0;ui.draw(ctx,v)}
  function tap(x,y){ui.tap({x,y},v);draw()}
  tap(96,84);tap(105,707)
  ui.pause();ui.tick(.1);draw();a.ok(labels.includes('暂停航程'));tap(195,435)
  for(let i=0;i<230;i++)ui.tick(.1)
  draw();tap(195,773);tap(318,773)
  for(let i=0;i<230;i++)ui.tick(.1)
  draw();a.equal(saved.photos.length,1);tap(195,471);tap(195,502)
  a.ok(labels.some(x=>x.includes('一 息    /')))
  tap(195,435);tap(195,788);tap(285,765);a.ok(!ui.active())
  delete global.wx
})
