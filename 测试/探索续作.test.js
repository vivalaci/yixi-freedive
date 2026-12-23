const test=require('node:test')
const a=require('node:assert/strict')
const o=require('../game/ocean')
const card=require('../game/postcard')
const act=o.action
const empty=()=>({items:[],photos:[]})
function run(s,stop=()=>s.phase==='end'){
  for(let i=0;i<23000&&!stop();i++)o.step(s,1/120)
  a.ok(stop())
}
test('潜伴稍等中断信任、静候后搭乘，秘境与普通同类照分开保存',()=>{
  const s=o.begin(true)
  run(s,()=>o.whaleHere(s));act(s,'move');act(s,'photo')
  run(s,()=>s.trust>.5)
  act(s,'buddy');a.equal(s.trust,0);o.step(s,.1);a.equal(s.trust,0)
  act(s,'buddy');run(s,()=>s.riding);act(s,'photo')
  run(s,()=>s.secret==='鲸歌庭');act(s,'photo');act(s,'return');act(s,'buddy');run(s)
  const b=o.collect(empty(),s)
  a.deepEqual(b.places,['鲸歌庭'])
  a.equal(b.photos.filter(p=>p.name==='巨鲸').length,2)
  a.ok(b.photos.some(p=>p.name==='鲸歌灵鳐'))
  a.ok(b.photos.some(p=>p.name==='双人纪念'&&p.secret==='鲸歌庭'&&p.helped&&p.maxDepth>=102))
})
test('双人邀请可撤回，等待、暂停与确认无重复扣费',()=>{
  const s=o.begin(true)
  run(s,()=>o.caveHere(s));act(s,'invite')
  const {air,depth}=s
  s.paused=true;act(s,'accept');o.step(s,.1);a.equal(s.air,air)
  s.paused=false;o.step(s,.1);a.equal(s.depth,depth)
  act(s,'cancel');a.ok(s.moving);a.ok(!s.secret)
  act(s,'invite');act(s,'accept');act(s,'accept')
  a.equal(s.secret,'双星湾');a.equal(s.air,air-.1-8)
  act(s,'move');o.step(s,.05);a.ok(!o.caveHere(s))
  act(s,'explore');a.equal(s.air,air-.1-8-.05)
})
test('五次相同随机流拾齐五件遗物；文字随实际物品，失败不写入',()=>{
  let b=empty()
  for(let i=0;i<5;i++){
    const s=o.begin(false,()=>.999,b.items)
    run(s,()=>s.depth>23);act(s,'explore');act(s,'return');run(s)
    b=o.collect(b,s);a.equal(b.items.length,i+1)
    a.equal(o.story(s.loot),o.tale[4-i])
  }
  const s=o.begin()
  run(s,()=>o.caveHere(s));act(s,'explore');act(s,'photo');run(s)
  a.equal(o.collect(b,s),b)
})
test('旧档的普通和洞穴同种照共存，纪念卡重玩不挤掉图鉴',()=>{
  const b=empty()
  b.photos.push({name:'月光水母',pair:false,secret:''})
  const s=o.begin()
  run(s,()=>o.caveHere(s));act(s,'explore');act(s,'photo');act(s,'return');run(s)
  let next=o.collect(b,s)
  a.equal(next.photos.length,2)
  const q=o.begin(true);act(q,'return');run(q)
  for(let i=0;i<100;i++)next=o.collect(next,q)
  a.equal(next.photos.length,3)
})
test('画布缺少 PNG 编码时可预览；无分享或上传调用',()=>{
  const c=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(t,k)=>t[k]||(()=>{})})
  const sprite={width:216,height:216,getContext:()=>c}
  const target={getContext:()=>c}
  a.equal(card.png(()=>target,sprite,o.snap(o.begin())),null)
  a.equal(target.width,1170);a.equal(target.height,1560)
})
test('随机航程覆盖五层、返程安全窗口与早返边界',()=>{
  let min=Infinity,max=0
  for(let i=0;i<60;i++){
    const s=o.begin(i%2===0,()=>i/60)
    const layers=new Set()
    for(let j=0;j<23000&&s.phase!=='end';j++){
      layers.add(o.zone(s.depth))
      if(i%3===0&&s.phase==='dive')act(s,'kick')
      if(i%3===1&&o.caveHere(s)){act(s,'explore');act(s,'move')}
      o.step(s,1/120)
    }
    a.equal(layers.size,5);a.equal(s.phase,'end');a.ok(!s.lost)
    min=Math.min(min,s.t);max=Math.max(max,s.t)
  }
  a.ok(min>=120&&max<=180)
  console.log('60 routes',min.toFixed(2),max.toFixed(2))
})
