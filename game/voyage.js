const o=require('./ocean')
const paint=require('./seascape')
const postcard=require('./postcard')
const crew=require('./crew')
const key='yixi.ocean.v1'
let book={photos:[],items:[]}, warning=''
try {
  const data=wx.getStorageSync(key)
  if(data && Array.isArray(data.photos)&&Array.isArray(data.items))book=data
} catch(e){warning='仅本次运行保存'}
let page='',s,index=0,buttons=[],chapter=0,print=null,notice=''
const printKey=key+'.lastPNG'
let decoded=null
function openCard(){
  go('card')
  try{
    const saved=wx.getStorageSync(printKey)
    if(!saved||saved.id!==JSON.stringify(book.photos[index])||!saved.png.startsWith('data:image/png;base64,iVBOR'))return
    print=saved.png
    notice='已读取本机 PNG · 不发送'
    if(!wx.createImage)return
    const image=wx.createImage()
    const current=print
    image.onload=()=>{if(print===current&&image.width===1170&&image.height===1560)decoded=image}
    image.onerror=()=>{if(print===current)notice='PNG 解码失败 · 显示原始构图'}
    image.src=current
  }catch(e){notice='显示原始构图'}
}
function prepare(sprite,card){
  try{
    print=postcard.png(()=>wx.createCanvas(),sprite,card)
    if(!print){notice='当前画布仅支持预览';return}
    // 单独保留最近一张 PNG，写入失败不影响快门记录。
    wx.setStorageSync(printKey,{id:JSON.stringify(card),png:print})
    notice='最近一张 PNG 已保存在本机 · 未发送'
  }catch(e){notice=print?'缓存不足 · 仅本次预览':'当前画布仅支持预览'}
}
const cover=o.begin()
cover.depth=11
function go(name){
  page=name;buttons=[];print=null;decoded=null;notice=''
}
function launch(pair){s=o.begin(pair,Math.random,book.items);go('sea')}
function tick(dt){
  if(page==='menu'){cover.t+=dt;return}
  if(page!=='sea')return
  o.step(s,dt)
  if(s.phase!=='end')return
  go('result')
  if(!s.lost){
    book=o.collect(book,s)
    try{wx.setStorageSync(key,book)}catch(e){warning='写入失败 · 仅本次运行保存'}
  }
}
function tap(p,v){
  if(!page){
    if(p.x<16||p.x>176||Math.abs(p.y-v.top-24)>21)return false
    go('menu');return true
  }
  const hit=buttons.find(b=>Math.abs(p.x-b.x)<b.w/2 && Math.abs(p.y-b.y)<22)
  if(hit)hit.fn()
  else if(page==='card')go('album')
  else if(page==='sea' && p.y>v.top+80 && p.y<v.bottom-170)crew.input(s,'kick')
  return true
}
function pause(){if(page==='sea')s.paused=true}
function draw(c,v){
  buttons=[]
  const top=v.top,b=v.bottom,m=v.center
  const ink='#06273c',mint='#96ffe0',gold='#ffdc93',white='#f5ffff'
  function box(x,y,w,h,color){c.fillStyle=color;c.fillRect(x-w/2,y-h/2,w,h)}
  function label(str,x,y,size=15,col=white){
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=col
    c.font='bold '+size+'px sans-serif';c.fillText(str,x,y)
  }
  function button(str,x,y,w,fn,color=ink){
    buttons.push({x,y,w,fn})
    box(x,y,w,42,color);label(str,x,y,15,color===ink?white:ink)
  }
  function menu(){go('menu')}
  function album(){index=book.photos.length-1;go('album')}

  const card=(page==='album'||page==='card')&&book.photos[index]
  if(page==='card'){
    box(195,v.h/2,390+2*v.pad,v.h,ink)
    const scale=Math.min(.94,(b-top-85)/postcard.height)
    c.save()
    c.translate(195-postcard.width*scale/2,top)
    c.scale(scale,scale)
    if(decoded)c.drawImage(decoded,0,0,postcard.width,postcard.height)
    else postcard.compose(c,v.sprite,card)
    c.restore()
    label(notice||'3 : 4   /   1170 × 1560   ·   不发送',195,b-65,13,gold)
    button('返回图鉴',99,b-25,156,()=>go('album'))
    button(print?'重新生成':'生成 PNG',286,b-25,158,()=>prepare(v.sprite,card),mint)
    return
  }
  paint(c,v,card||o.snap(['menu','album','journal','guide'].includes(page)?cover:s))
  if(page==='journal'){
    const item=o.relics[chapter],opened=book.items.includes(item)
    box(195,m,360,398,'rgba(3,27,52,.94)')
    label('海底来信   /   '+book.items.length+' · 5',195,m-157,19,gold)
    label('0'+(chapter+1)+'   '+(opened?item:'尚未拾得'),195,m-100,23,mint)
    label(opened?o.story(item):'沉船或洞穴中拾取，安全带回。',195,m-52,15)
    label(book.items.length===5?'终章 · 他留下的不是宝藏，是回家的路。':'集齐五件遗物，读完他的故事。',195,m,14,gold)
    label('秘境  /  '+((book.places||[]).join(' · ')||'尚未归航记录'),195,m+46,14)
    button('上一页',87,m+126,92,()=>{chapter=(chapter+4)%5})
    button('图鉴',195,m+126,96,()=>go('album'),mint)
    button('下一页',303,m+126,92,()=>{chapter=(chapter+1)%5})
    return
  }
  if(page==='guide'){
    box(195,m,366,450,'rgba(3,27,52,.95)')
    const unlocked=new Set(book.photos.map(p=>p.name))
    label('海洋图鉴   '+o.catalog.filter(n=>unlocked.has(n)).length+' / '+o.catalog.length,195,m-193,20,mint)
    o.catalog.forEach((name,i)=>{
      const x=i%2?280:110,y=m-147+45*Math.floor(i/2)
      if(unlocked.has(name))button(name,x,y,162,()=>{index=book.photos.findIndex(p=>p.name===name);go('album')},mint)
      else label(i<10?o.zones[Math.floor(i/2)]+' · ?':['静候巨鲸','返航海面','两人探洞','随鲸下潜'][i-10],x,y,13,gold)
    })
    button('返回相册',195,m+181,168,()=>go('album'))
    return
  }
  if(page==='album'){
    const count=book.items.length
    box(195,top+34,356,68,ink)
    label(card?card.name+'   /   '+Math.floor(card.depth)+' m':'图鉴尚空 · 拍照后安全返航',195,top+21,20,mint)
    label(card?'一 息    ·    '+(card.secret||o.zones[o.zone(card.depth)])+'    '+(index+1)+' / '+book.photos.length:'一 息    ·    海底来信',195,top+48,13)
    box(195,b-99,366,98,ink)
    label('遗物 '+count+'/5   '+book.items.join(' · '),195,b-127,13,gold)
    label(o.story(book.items[count-1])||'沉船与洞穴中，藏着一位潜水员的来信。',195,b-97,14)
    label(warning||'本机收藏   /   未外发',195,b-69,12,mint)
    button('生物索引',104,top+95,152,()=>go('guide'))
    button('海底来信',286,top+95,152,()=>{chapter=Math.max(0,o.relics.indexOf(book.items[count-1]));go('journal')})
    if(card){
      const flip=n=>{index=(index+n+book.photos.length)%book.photos.length}
      button('上一张',68,b-22,104,()=>flip(-1))
      button('下一张',322,b-22,104,()=>flip(1))
      button('看卡片',195,Math.min(m+67,b-173),108,openCard,mint)
    }
    button('返回',195,b-22,110,menu)
    return
  }
  if(page==='menu'){
    label('一  息',195,top+60,42)
    label('海域探索   /   一次呼吸的航程',195,top+105,16)
    box(195,b-173,356,72,ink)
    label('自动巡游 · 停留等鲸 · 余量归零前折返',195,b-186,15,mint)
    label('幻想深度与气息仅供游戏，请保持自然呼吸',195,b-159,13)
    button('独自下潜',105,b-103,168,()=>launch(false),mint)
    button('同屏双人',285,b-103,168,()=>launch(true),gold)
    button('摄影图鉴',105,b-45,168,album)
    button('训练池',285,b-45,168,()=>go(''))
    return
  }
  if(page==='result'||s.paused){
    box(195,m,350,306,'rgba(3,27,52,.94)')
    if(s.paused){
      label('暂停航程',195,m-80,26)
      button('继续',195,m,204,()=>{s.paused=false},mint)
      button('放弃本局',195,m+66,204,menu)
    }else{
      label(s.lost?'救援返航':'平安归航',195,m-97,28,mint)
      label(s.lost?'气息耗尽，本次发现未入册':Math.round(s.t)+' 秒  ·  '+s.shots.length+' 张摄影  ·  '+(s.loot||'未拾遗物'),195,m-51)
      label(warning||'遗物 '+book.items.length+' / 5   ·   本机图鉴 '+book.photos.length,195,m-18,13,gold)
      button('查看图鉴',195,m+36,200,album,mint)
      button('返回海域',195,m+95,200,menu)
    }
    return
  }
  const dive=s.phase==='dive',margin=Math.floor(o.reserve(s))
  const whale=o.whaleHere(s),cave=o.caveHere(s),wreck=dive&&!s.loot&&s.depth>=23&&s.depth<37
  box(163,top+37,298,74,'rgba(2,27,51,.85)')
  label((s.secret||o.zones[o.zone(s.depth)])+'   '+Math.floor(s.depth)+' m  ·  '+o.subject(s),163,top+18,15)
  // 气息条颜色编码：绿(宽裕) → 金(注意) → 橙(该返了)
  const barColor = margin >= 20 ? mint : margin >= 12 ? gold : '#ff8c42'
  label('气息 '+Math.ceil(s.air), 100, top+43, 14, barColor)
  box(163,top+62,264,4,'#416379')
  box(31+132*s.air/173,top+62,264*s.air/173,4,barColor)
  button('Ⅱ',348,top+22,52,pause)
  // 巨鲸信任值改三段式情境文字，取消百分比数字
  const whaleHint = s.trust < 0.35 ? '它在游近……' : s.trust < 0.75 ? '它停下来看你了' : '跟它走 →'
  let hint=s.phase==='breach'?'巨鲸跃浪 · 快拍下这一刻':!dive?'正在返航 · 水面有惊喜':
    s.riding?'随鲸下潜 · 前往鲸歌庭':whale?(s.moving?'巨鲸出现 · 停留静候，别追赶':whaleHint):
    cave?'发现洞穴 · 探索消耗 8 气息':wreck?'沉船遗物 · 拾取消耗 4 气息':
    s.secret?'隐藏海域 · 继续巡游离开':s.moving?'轻点海水踢蹼 · 可停留取景':'静静漂浮 · 气息仍在消耗'
  if(dive&&s.pair&&!s.buddy)hint='潜伴示意稍等 · 点 OK 再同行'
  if(s.invite&&cave)hint='已发探洞手势 · 等潜伴确认'
  if(s.until>s.t)hint=s.note
  if(dive&&margin<12)hint='余量紧张 · 请立即返航'
  box(195,b-145,356,39,ink);label(hint,195,b-145,15,gold)
  const act=k=>()=>crew.input(s,k)
  if(s.pair&&dive)button('潜伴 · 返航',93,top+103,150,act('surface'))
  if(s.invite&&cave){
    button('潜伴 · 确认',99,b-95,158,act('accept'),mint)
    button('取消探洞',290,b-95,158,act('cancel'),gold)
  }else{
    if(s.pair && !s.riding && s.phase!=='breach')button(!dive?(s.helped?'护送中':'潜伴 · 护送'):s.buddy?'潜伴 · 稍等':'潜伴 · OK',99,b-95,158,act(dive?'buddy':'assist'),gold)
    if(cave||wreck)button(cave?(s.pair?'邀伴探洞 −8':'探洞 −8'):'拾取 −4',290,b-95,158,act(cave&&s.pair?'invite':'explore'),gold)
  }
  if(dive&&!s.riding&&!s.invite)button(s.moving?'停留':'继续',72,b-37,109,act('move'))
  button('拍照 '+s.shots.length,195,b-37,116,act('photo'),mint)
  if(dive)button('返航',318,b-37,109,act('return'))
}
module.exports={draw,tick,tap,pause,active:()=>!!page,getBook:()=>book}
