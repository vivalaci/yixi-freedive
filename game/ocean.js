// 幻想航程单位与现实潜水参数无关。
const zones = ['日光珊瑚庭','沉船花园','鲸鲨遗城','萤光洞窟','星落之海']
const species = [['小丑鱼','金色小丑鱼'],['海龟','银色鱼群'],['鲸鲨','星斑鲸鲨'],['灯笼水母','蓝萤鱼'],['星云鳐','月光水母']]
const relics = ['相机','日记','怀表','照片','潜水面镜']
const tale = ['相机里有一张空白底片。','日记写着：等它先靠近。','怀表停在鲸歌响起的那一刻。','照片背面有两道回航的白浪。','面镜上刻着：我和鲸，都已平安回家。']
const zone = d => d < 20 ? 0 : d < 40 ? 1 : d < 60 ? 2 : d < 100 ? 3 : 4
const catalog = species.flat().concat(['巨鲸','巨鲸跃浪','双生鳐','鲸歌灵鳐'])
const story = item => tale[relics.indexOf(item)]
const photoKey = p => [p.name,p.secret||'',!!p.pair,!!p.riding].join('/')
function begin(pair=false, random=Math.random, found=[]) {
  const missing=relics.filter(item=>!found.includes(item))
  const pool=missing.length?missing:relics
  return { pair, phase:'dive', t:0, depth:0, air:173, moving:true, speed:0,
    fish:species.map(a=>a[Math.floor(random()*2)]), cave:62+Math.floor(random()*25),
    whale:41+Math.floor(random()*8), trust:0, met:false, riding:false, secret:'',
    relic:pool[Math.floor(random()*pool.length)],visited:[],maxDepth:0,memorial:null,invite:false, loot:'', shots:[], note:'', until:0,
    sequence:{lead:0,buddy:0},buddy:pair, kickAt:-10, helped:false, paused:false }
}
const reserve = s => s.air - s.depth / (s.helped ? 2.6 : 2) - 5
const whaleHere = s => s.phase==='dive' && !s.met && s.depth>=s.whale && s.depth<s.whale+9
const caveHere = s => s.phase==='dive' && !s.riding && !s.secret && !s.entered && s.depth>=s.cave && s.depth<s.cave+10
function subject(s) {
  if(s.phase==='breach') return '巨鲸跃浪'
  if(s.riding || whaleHere(s)) return '巨鲸'
  if(s.secret==='鲸歌庭')return '鲸歌灵鳐'
  if(s.secret) return s.secret==='双星湾'?'双生鳐':'月光水母'
  return s.fish[zone(s.depth)]
}
function snap(s) {
  return {name:subject(s),t:s.t,depth:s.depth,pair:s.pair,secret:s.secret,
    waiting:s.pair&&!s.buddy,helped:s.helped,scene:s.secret||zones[zone(s.depth)],kick:Math.max(0,1-(s.t-s.kickAt)/1.4),trust:s.trust,up:s.phase==='home',riding:s.riding,speed:s.speed}
}
function discover(s,name){
  s.secret=name
  s.visited.push(name)
  if(s.pair)s.memorial=snap(s)
}
function note(s,msg){s.note=msg;s.until=s.t+2}
function action(s,key) {
  if(s.paused || s.phase==='end') return
  if(key==='photo'){
    const shot=snap(s)
    s.shots=s.shots.filter(p=>photoKey(p)!==photoKey(shot)).concat(shot)
    if(s.pair&&!s.memorial)s.memorial=shot
    note(s,'已拍 · '+shot.name)
    return
  }
  if(key==='invite' && s.pair && !s.invite && caveHere(s)){
    if(!s.buddy){note(s,'等待潜伴 OK 再入洞');return}
    s.invite=true;s.speed=0;s.wasMoving=s.moving;s.moving=false;s.until=0
    return
  }
  if(s.invite){
    if(key==='cancel'){s.invite=false;s.moving=s.wasMoving;return}
    if(key==='accept'){s.invite=false;key='explore'}
    else if(key==='return')s.invite=false
    else return
  }
  if(key==='buddy' && s.pair){
    if(s.phase==='home'){s.helped=true;note(s,'潜伴 · 护送返航')}
    else if(s.phase==='dive'&&!s.riding){
      s.buddy=!s.buddy
      if(!s.buddy)s.trust=0
      note(s,s.buddy?'潜伴 · OK，同行':'潜伴 · 稍等')
    }
    return
  }
  if(s.phase!=='dive')return
  if(key==='kick' && s.moving && !s.riding && (!s.pair||s.buddy) && s.t-s.kickAt>=1.4){
    s.kickAt=s.t
    if(whaleHere(s)){s.met=true;note(s,'巨鲸游远了 · 下次静候')}
  }
  if(key==='return'){
    if(s.pair&&!s.memorial)s.memorial=snap(s)
    s.phase='home';s.riding=false;s.secret='';s.trust=0;s.moving=false
  }else if(key==='move' && !s.riding){
    s.moving=!s.moving
    if(s.moving)s.trust=0
  }else if(key==='explore' && caveHere(s)){
    if(s.pair&&!s.buddy){note(s,'等待潜伴 OK 再入洞');return}
    if(s.air<=8){note(s,'气息不足 · 请返航');return}
    s.air-=8;s.entered=true;s.moving=false;s.speed=0
    discover(s,s.pair?'双星湾':'回声洞')
    const got=!s.loot
    s.loot=s.relic
    note(s,s.secret+(got?' · 拾到'+s.loot:' · 发现新景'))
  }else if(key==='explore' && s.depth>=23 && s.depth<37 && !s.loot){
    if(s.air<=4){note(s,'气息不足 · 请返航');return}
    s.loot=s.relic;s.air-=4;note(s,'拾到遗物 · '+s.loot)
  }
}
function step(s,dt){
  if(s.paused||s.phase==='end') return
  s.t+=dt
  if(s.phase==='breach'){
    if(s.t>=s.finish)s.phase='end'
    return
  }
  s.air-=dt
  if(s.air<=0){s.lost=true;s.phase='end';return}
  if(s.phase==='home'){
    s.speed=s.helped?-2.6:-2
    s.depth=Math.max(0,s.depth+s.speed*dt)
    if(!s.depth){s.phase='breach';s.finish=s.t+5;s.speed=0}
    return
  }
  if(whaleHere(s)&&!s.moving&&(!s.pair||s.buddy)){
    s.trust=Math.min(1,s.trust+dt/6)
    if(s.trust===1){s.met=true;s.riding=true;s.moving=true;note(s,'巨鲸邀你同行')}
  }
  const cruising=s.moving && (!s.pair||s.buddy)
  if(s.secret && cruising)s.secret=''
  const push=Math.max(0,1-(s.t-s.kickAt)/1.4)
  const target=s.riding?1.65:cruising?1.25+0.52*push:0
  s.speed+=(target-s.speed)*Math.min(1,dt*4)
  s.depth+=s.speed*dt
  s.maxDepth=Math.max(s.maxDepth,Math.min(s.depth,112))
  if(s.riding && s.depth>=102){
    s.riding=s.moving=false;s.speed=0
    discover(s,'鲸歌庭')
    note(s,'抵达隐藏海域 · 鲸歌庭')
  }
  if(s.depth>=112){s.depth=112;action(s,'return')}
}
function collect(book,s){
  if(s.phase!=='end'||s.lost)return book
  const items=book.items.slice()
  if(s.loot&&!items.includes(s.loot))items.push(s.loot)
  // 同一物种的普通、隐藏、同行镜头分别收藏，纪念卡不挤掉旧图鉴。
  const gallery=new Map()
  function save(p){
    const id=photoKey(p)
    gallery.delete(id)
    gallery.set(id,p)
  }
  for(const p of book.photos)save(p)
  for(const p of s.shots)save(p)
  if(s.pair){
    const frame=s.memorial||snap(s)
    save({...frame,name:'双人纪念',animal:frame.name,helped:s.helped,maxDepth:s.maxDepth})
  }
  const places=Array.from(new Set([...(book.places||[]),...s.visited]))
  return {items,photos:Array.from(gallery.values()),places}
}
module.exports={catalog,story,relics,zones,zone,begin,step,action,subject,snap,collect,reserve,whaleHere,caveHere,tale}
