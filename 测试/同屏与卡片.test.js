const test=require('node:test')
const a=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const o=require('../game/ocean')
const crew=require('../game/crew')
test('双副本同输入逐步一致，拒绝越席、重发和跳序',()=>{
  const left=o.begin(true,()=>.44),right=o.begin(true,()=>.44)
  function both(role,seq,key,ok=true){
    for(const s of [left,right])a.equal(crew.apply(s,{role,seq,key}),ok)
    a.deepEqual(left,right)
  }
  function wait(until){
    for(let i=0;i<23000&&!until(left);i++){
      o.step(left,1/120);o.step(right,1/120)
      if(i%120===0)a.deepEqual(left,right)
    }
    a.ok(until(left));a.deepEqual(left,right)
  }
  both('lead',1,'accept',false)
  both('buddy',1,'buddy')
  both('buddy',1,'buddy',false)
  both('buddy',3,'buddy',false)
  both('buddy',2,'buddy')
  wait(o.caveHere)
  both('lead',1,'invite');both('lead',2,'invite')
  both('lead',3,'cancel');a.ok(left.moving)
  both('lead',4,'invite')
  both('buddy',3,'accept');both('buddy',3,'accept',false)
  a.equal(left.secret,'双星湾')
  both('lead',5,'photo')
  both('buddy',4,'surface');both('buddy',5,'assist')
  wait(s=>s.phase==='end')
  a.ok(!left.lost&&left.helped)
  const book={photos:[],items:[]}
  a.deepEqual(o.collect(book,left),o.collect(book,right))
})
test('潜伴可中断邀约独立返航，迟到的确认不再扣气息',()=>{
  const s=o.begin(true,()=>0)
  while(!o.caveHere(s))o.step(s,1/60)
  crew.input(s,'invite');const air=s.air
  crew.input(s,'surface');crew.input(s,'accept')
  a.equal(s.phase,'home');a.equal(s.air,air);a.ok(!s.secret)
})
test('旧档打开索引、故事终章、真实 PNG 字节在模拟缓存跨重启保持',()=>{
  const png=fs.readFileSync(path.join(__dirname,'海域卡片样张','鲸歌灵鳐.png'))
  const data='data:image/png;base64,'+png.toString('base64')
  const shot={...o.snap(o.begin()),name:'鲸歌灵鳐',secret:'鲸歌庭',depth:102}
  const key='yixi.ocean.v1',db=new Map([[key,{items:o.relics.slice().reverse(),photos:[shot]}]])
  const labels=[]
  let restored=false
  const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),fillText:x=>labels.push(x),
    drawImage(img){if(img.src===data)restored=true}},
    {get:(t,k)=>t[k]||(()=>{})})
  const v={top:60,bottom:810,h:844,center:435,pad:0,sprite:{width:216,height:216,getContext:()=>ctx}}
  global.wx={getStorageSync:k=>db.get(k),setStorageSync:(k,v)=>db.set(k,v),
    createCanvas:()=>({getContext:()=>ctx,toDataURL:()=>data}),
    createImage:()=>({width:1170,height:1560,set src(x){this.data=x;this.onload()},get src(){return this.data}})}
  let ui
  function tap(x,y){ui.tap({x,y},v);labels.length=0;ui.draw(ctx,v)}
  function open(){
    delete require.cache[require.resolve('../game/voyage')]
    ui=require('../game/voyage')
    tap(96,84);tap(105,765)
  }
  open();tap(286,155)
  a.ok(labels.some(t=>t.includes('终章')));a.ok(labels.includes(o.story('相机')))
  tap(195,561);tap(104,155);a.ok(labels.some(t=>t.includes('1 / 14')))
  tap(280,558);tap(195,502);tap(286,785)
  a.equal(db.get(key+'.lastPNG').png,data)
  a.equal(db.get(key).photos[0],shot)
  open();tap(195,502);a.ok(restored)
  a.ok(labels.some(t=>t.includes('已读取本机 PNG')))
  delete global.wx
})
