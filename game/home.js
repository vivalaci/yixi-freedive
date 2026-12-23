// 主界面 · 版本三：技能雷达 + 任务链
const PROFILE_KEY = 'yixi.profile.v1'
const DEF = {
  name:'Vijay', level:7, xp:620, xpNext:1000, streak:7, rank:'探索者 Ⅱ',
  skills:{entry:80,rhythm:72,eq:90,posture:65,explore:55},
  dives:23, bestDepth:28, bestScore:86, mode:1,
  missions:[
    {id:'posture',name:'姿态突破',desc:'连续 3 局保持全程无碰壁',done:1,total:3,xp:80,status:'active'},
    {id:'gallery',name:'图鉴猎手',desc:'探索中拍摄 5 种不同生物',done:3,total:5,xp:120,status:'pending'},
    {id:'whale',  name:'巨鲸同行',desc:'完成「图鉴猎手」后解锁',  done:0,total:1,xp:200,status:'locked'}
  ],
  achievements:['首潜成功','节奏达人']
}
const hasWx = typeof wx !== 'undefined'
let profile
try {
  const s = hasWx ? wx.getStorageSync(PROFILE_KEY) : null
  profile = (s && s.skills) ? Object.assign({}, DEF, s) : Object.assign({}, DEF)
} catch(e) { profile = Object.assign({}, DEF) }
function save(){ try{ if(hasWx) wx.setStorageSync(PROFILE_KEY,profile) }catch(e){} }

function recordDive(sc, ds) {
  if (!sc) return
  profile.dives++
  if (ds.turnDepth > profile.bestDepth) profile.bestDepth = ds.turnDepth
  if (sc.total > profile.bestScore) profile.bestScore = sc.total
  const sk = profile.skills, f=(o,v)=>Math.min(99,Math.max(1,Math.round(o*.75+v*4*.25)))
  sk.entry=f(sk.entry,sc.entryScore); sk.rhythm=f(sk.rhythm,sc.rhythmScore)
  sk.eq=f(sk.eq,sc.earScore); sk.posture=f(sk.posture,sc.postureScore)
  profile.xp += sc.total
  while (profile.xp >= profile.xpNext) { profile.level++; profile.xp-=profile.xpNext; profile.xpNext=Math.round(profile.xpNext*1.3) }
  if (!ds.wall && ds.turnDepth===12) {
    const m=profile.missions.find(m=>m.id==='posture')
    if (m&&m.status==='active') { m.done=Math.min(m.total,m.done+1); if(m.done>=m.total){m.status='done';profile.xp+=m.xp} }
  }
  if (!profile.achievements.includes('首潜成功')) profile.achievements.push('首潜成功')
  if (sc.total>=85 && !profile.achievements.includes('节奏达人')) profile.achievements.push('节奏达人')
  save()
}

function recordExplore(book) {
  profile.skills.explore=Math.min(99,Math.round(profile.skills.explore*.75+(book.photos.length/14*100)*.25))
  const m=profile.missions.find(m=>m.id==='gallery')
  if (m&&m.status!=='locked') {
    m.done=Math.min(m.total,book.photos.length)
    if (m.done>=m.total) { m.status='done'; profile.xp+=m.xp; const w=profile.missions.find(m=>m.id==='whale'); if(w)w.status='active' }
  }
  save()
}
// ── 绘制工具 ────────────────────────────────────────────
let _c
const ink='#04243c',gold='#ffda60',mint='#76ffe0',white='#f4ffff'
const muted='rgba(196,255,251,0.48)',warn='#ff8c42',pur='#b88dff',pink='#ff6b9d'
function fr(x,y,w,h,col,r=0){
  _c.fillStyle=col
  if(!r){_c.fillRect(x,y,w,h);return}
  _c.beginPath();_c.roundRect?_c.roundRect(x,y,w,h,r):(_c.rect(x,y,w,h))
  _c.fill()
}
function sk(col,pts,lw){
  _c.beginPath();_c.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)_c.lineTo(pts[i],pts[i+1])
  _c.strokeStyle=col;_c.lineWidth=lw;_c.stroke()
}
function circ(x,y,r,col,fill=true){
  _c.beginPath();_c.arc(x,y,r,0,Math.PI*2)
  if(fill){_c.fillStyle=col;_c.fill()}else{_c.strokeStyle=col;_c.stroke()}
}
function txt(str,x,y,size,col,align='center',bold=false){
  _c.fillStyle=col
  _c.font=(bold?'500 ':'')+size+'px -apple-system,"PingFang SC","Microsoft YaHei",sans-serif'
  _c.textAlign=align;_c.textBaseline='middle';_c.fillText(str,x,y)
}
function pill(x,y,w,h,col){
  const r=h/2,dx=(w-h)/2
  _c.beginPath()
  _c.arc(x+dx,y,r,-Math.PI/2,Math.PI/2)
  _c.arc(x-dx,y,r,Math.PI/2,Math.PI*1.5)
  _c.closePath();_c.fillStyle=col;_c.fill()
}

// ── 点击区域 ────────────────────────────────────────────
let _btns=[], _scroll=0, _dragging=false, _dragY=0, _contentH=820
function reg(x,y,w,h,fn){ _btns.push({x,y,w,h,fn}) }

function hitTest(px,py){
  for(const b of _btns){
    if(px>=b.x&&px<=b.x+b.w&&py+_scroll>=b.y&&py+_scroll<=b.y+b.h) return b
  }
  return null
}

// ── 技能雷达绘制 ────────────────────────────────────────
function drawRadar(cx,cy,size,sk){
  const axes=[
    {label:'入水',val:sk.entry/100},
    {label:'节奏',val:sk.rhythm/100},
    {label:'耳压',val:sk.eq/100},
    {label:'姿态',val:sk.posture/100},
    {label:'探索',val:sk.explore/100},
    {label:'综合',val:Math.round((sk.entry+sk.rhythm+sk.eq+sk.posture+sk.explore)/5)/100}
  ]
  const n=axes.length, r=size, step=Math.PI*2/n, offset=-Math.PI/2
  // 网格
  for(let ring=1;ring<=3;ring++){
    _c.beginPath()
    for(let i=0;i<n;i++){
      const a=offset+i*step, x=cx+Math.cos(a)*r*(ring/3), y=cy+Math.sin(a)*r*(ring/3)
      i===0?_c.moveTo(x,y):_c.lineTo(x,y)
    }
    _c.closePath();_c.strokeStyle='rgba(118,255,224,0.1)';_c.lineWidth=0.8;_c.stroke()
  }
  // 轴
  for(let i=0;i<n;i++){
    const a=offset+i*step
    sk_axis(cx,cy,cx+Math.cos(a)*r,cy+Math.sin(a)*r)
  }
  // 数据面
  _c.beginPath()
  axes.forEach(({val},i)=>{
    const a=offset+i*step, x=cx+Math.cos(a)*r*val, y=cy+Math.sin(a)*r*val
    i===0?_c.moveTo(x,y):_c.lineTo(x,y)
  })
  _c.closePath()
  _c.fillStyle='rgba(118,255,224,0.12)';_c.fill()
  _c.strokeStyle=mint;_c.lineWidth=1.5;_c.stroke()
  // 点 + 标签
  const cols=[mint,gold,pur,warn,pink,white]
  axes.forEach(({label,val},i)=>{
    const a=offset+i*step
    const px=cx+Math.cos(a)*r*val, py=cy+Math.sin(a)*r*val
    circ(px,py,3,cols[i])
    const lx=cx+Math.cos(a)*(r+14), ly=cy+Math.sin(a)*(r+14)
    txt(label,lx,ly,9,muted)
  })
}
function sk_axis(x1,y1,x2,y2){
  _c.beginPath();_c.moveTo(x1,y1);_c.lineTo(x2,y2)
  _c.strokeStyle='rgba(118,255,224,0.12)';_c.lineWidth=0.6;_c.stroke()
}

// ── 主绘制函数 ──────────────────────────────────────────
function draw(ctx, view, scorecard, oceanBook) {
  _c=ctx; _btns=[]
  const W=390, h=view.h, top=view.top, bot=view.bottom
  // 背景
  fr(0,0,W,h,'#020e22')
  // 粒子装饰（静态，用时间驱动轻微漂移）
  const t=(Date.now()/1000)%100
  for(let i=0;i<22;i++){
    const px=(i*79+6*Math.sin(t*.3+i))%W
    const py=((i*113+t*(0.3+i*.02))%(_contentH))
    const r=0.8+i%3*0.5, op=0.03+Math.abs(Math.sin(i+t*.2))*.06
    circ(px,py,r,`rgba(118,255,224,${op.toFixed(2)})`)
  }

  const oy=_scroll  // scroll offset
  let y=-oy+top

  // ── 顶栏 ─────────────────────────────────────────────
  txt('一 息  ·  FREE DIVE',W/2,y+16,13,'rgba(118,255,224,0.5)')
  // 通知点
  circ(W-28,y+16,8,'rgba(196,255,251,0.1)')
  fr(W-31,y+13,5,6,white)
  fr(W-29,y+11,5,5,white)
  circ(W-24,y+10,3.5,warn)
  // 个人图标
  circ(W-52,y+16,8,'rgba(196,255,251,0.1)')
  circ(W-52,y+13,3,'rgba(196,255,251,0.45)')
  sk('rgba(196,255,251,0.45)',[W-56,y+22,W-48,y+22],1.4)
  y+=40

  // ── 玩家卡 ──────────────────────────────────────────
  fr(16,y,W-32,104,'rgba(4,30,56,0.88)',14)
  _c.save();_c.strokeStyle='rgba(118,255,224,0.18)';_c.lineWidth=0.5
  _c.beginPath();_c.roundRect?_c.roundRect(16,y,W-32,104,14):_c.rect(16,y,W-32,104)
  _c.stroke();_c.restore()
  // 头像
  fr(28,y+12,52,52,'rgba(13,98,138,0.6)',14)
  _c.save();_c.strokeStyle='rgba(118,255,224,0.3)';_c.lineWidth=1.5
  _c.beginPath();_c.roundRect?_c.roundRect(28,y+12,52,52,14):_c.rect(28,y+12,52,52)
  _c.stroke();_c.restore()
  txt(profile.name[0],54,y+38,22,mint,'center',true)
  // 玩家信息
  txt(profile.name,100,y+26,16,white,'left',true)
  txt('AIDA2 · '+profile.rank,100,y+44,11,muted,'left')
  // 连续天数
  txt('🔥',102,y+62,12,gold,'left')
  txt(profile.streak+' 天连续',117,y+62,11,muted,'left')
  // 右侧等级框
  fr(W-70,y+16,42,54,'rgba(255,218,96,0.1)',10)
  _c.save();_c.strokeStyle='rgba(255,218,96,0.28)';_c.lineWidth=0.5
  _c.beginPath();_c.roundRect?_c.roundRect(W-70,y+16,42,54,10):_c.rect(W-70,y+16,42,54)
  _c.stroke();_c.restore()
  txt(profile.level.toString(),W-49,y+37,20,gold,'center',true)
  txt('等级',W-49,y+56,9,'rgba(255,218,96,0.6)','center')
  // XP 条
  fr(28,y+86,W-60,6,'rgba(118,255,224,0.07)',3)
  const xpW=Math.max(4,(W-60)*profile.xp/profile.xpNext)
  fr(28,y+86,xpW,6,mint,3)
  txt(profile.xp+'/'+profile.xpNext+' xp',W-32,y+89,9,muted,'right')
  y+=118

  // ── 核心数字 ─────────────────────────────────────────
  const stats=[
    {v:profile.bestDepth+' m',l:'最深记录',c:mint},
    {v:profile.bestScore+'',l:'最高评分',c:gold},
    {v:profile.dives+'',l:'总潜次',c:white},
    {v:profile.achievements.length+'',l:'成就',c:'#ff6b6b'}
  ]
  stats.forEach(({v,l,c},i)=>{
    const sx=16+i*94+47
    txt(v,sx,y+14,20,c,'center',true)
    txt(l,sx,y+32,10,muted,'center')
  })
  // 分隔线
  for(let i=1;i<4;i++) fr(16+i*94,y,0.5,42,'rgba(118,255,224,0.1)')
  y+=54

  // ── 技能雷达 + 分项条 ─────────────────────────────────
  txt('技能分析',30,y+10,12,muted,'left',true)
  y+=22
  drawRadar(90,y+65,52,profile.skills)
  // 右侧分项条
  const skArr=[
    {n:'入水',v:profile.skills.entry,c:mint},
    {n:'节奏',v:profile.skills.rhythm,c:gold},
    {n:'耳压',v:profile.skills.eq,c:pur},
    {n:'姿态',v:profile.skills.posture,c:warn},
    {n:'探索',v:profile.skills.explore,c:pink}
  ]
  skArr.forEach(({n,v,c},i)=>{
    const bx=160, by=y+10+i*24
    txt(n,bx,by+6,11,muted,'left')
    fr(bx+28,by+2,170,8,'rgba(255,255,255,0.07)',4)
    fr(bx+28,by+2,Math.round(170*v/100),8,c,4)
    txt(v.toString(),bx+204,by+6,11,c,'left',true)
  })
  y+=140

  // ── 今日挑战 ─────────────────────────────────────────
  txt('今日挑战',30,y+6,12,muted,'left',true)
  y+=22
  fr(16,y,W-32,72,'rgba(255,218,96,0.07)',12)
  _c.save();_c.strokeStyle='rgba(255,218,96,0.22)';_c.lineWidth=0.5
  _c.beginPath();_c.roundRect?_c.roundRect(16,y,W-32,72,12):_c.rect(16,y,W-32,72)
  _c.stroke();_c.restore()
  fr(28,y+16,44,44,'rgba(255,218,96,0.1)',10)
  txt('★',50,y+38,22,gold)
  txt('零碰壁下潜',86,y+22,14,gold,'left',true)
  txt('全程保持姿态，完成 12 m 且评分 ≥ 80',86,y+40,11,muted,'left')
  fr(86,y+54,120,16,'rgba(255,218,96,0.12)',8)
  txt('+150 xp · 成就进度 ×1',146,y+62,10,gold,'center')
  txt('▸',W-30,y+36,16,'rgba(255,218,96,0.4)')
  reg(16,y,W-32,72,()=>{ profile.mode=0; onStart() })
  y+=86

  // ── 下一潜目标（任务链）──────────────────────────────
  txt('下一潜目标',30,y+6,12,muted,'left',true)
  txt('任务树 ›',W-16,y+6,11,'rgba(118,255,224,0.5)','right')
  y+=22
  const mCols={active:warn,pending:mint,done:'rgba(118,255,224,0.4)',locked:'rgba(255,255,255,0.15)'}
  profile.missions.forEach((m,i)=>{
    const locked=m.status==='locked'
    const col=mCols[m.status]||muted
    const iy=y+i*74
    // 连接线
    if(i<profile.missions.length-1) fr(32,iy+36,1.5,38,'rgba(118,255,224,0.1)')
    // 节点圆
    _c.save()
    _c.globalAlpha=locked?.35:1
    circ(32,iy+20,16,'rgba(4,30,56,0.9)')
    _c.strokeStyle=col;_c.lineWidth=1.5;_c.beginPath();_c.arc(32,iy+20,16,0,Math.PI*2);_c.stroke()
    if(locked){
      fr(29,iy+16,6,8,muted,2);fr(26,iy+20,12,10,muted,3)
    } else {
      txt(m.status==='done'?'✓':m.done.toString(),32,iy+20,12,col,'center',true)
    }
    // 任务信息
    txt(m.name+(m.status==='active'?' · 进行中':''),58,iy+14,13,locked?'rgba(255,255,255,0.25)':white,'left',true)
    txt(m.desc,58,iy+30,11,locked?'rgba(196,255,251,0.2)':muted,'left')
    if(!locked){
      fr(58,iy+46,80,16,'rgba(118,255,224,0.07)',8)
      txt('+'+m.xp+' xp',98,iy+54,10,mint,'center')
      // 进度
      txt(m.done+'/'+m.total,W-20,iy+20,13,m.status==='active'?col:muted,'right',true)
    }
    _c.restore()
    if(!locked) reg(16,iy,W-32,68,()=>{ if(m.status==='active'){profile.mode=1;onStart()} })
  })
  y+=profile.missions.length*74+8

  // ── 模式快选 ─────────────────────────────────────────
  const modeData=[
    {n:'训练',sub:'12 m · 练习评分',c:mint,ic:'⊕'},
    {n:'游玩',sub:'海域探索\n图鉴收集',c:gold,ic:'◎'},
    {n:'竞技',sub:'即将\n开放',c:warn,ic:'★',locked:true}
  ]
  modeData.forEach(({n,sub,c,ic,locked:lk},i)=>{
    const mx=16+i*120, mw=112
    fr(mx,y,mw,86,'rgba(2,14,34,0.90)',12)
    _c.save();_c.strokeStyle=profile.mode===i?`rgba(255,218,96,0.4)`:'rgba(118,255,224,0.1)';_c.lineWidth=0.5
    _c.beginPath();_c.roundRect?_c.roundRect(mx,y,mw,86,12):_c.rect(mx,y,mw,86)
    _c.stroke();_c.restore()
    _c.save();_c.globalAlpha=lk?.38:1
    fr(mx+36,y+10,40,36,'rgba(118,255,224,0.07)',10)
    txt(ic,mx+56,y+28,18,c)
    txt(n,mx+56,y+54,12,profile.mode===i?gold:white,'center',true)
    sub.split('\n').forEach((line,li)=>txt(line,mx+56,y+66+li*13,9,muted,'center'))
    _c.restore()
    if(!lk) reg(mx,y,mw,86,()=>{profile.mode=i;save()})
  })
  y+=100

  // ── 成就小条 ─────────────────────────────────────────
  const achAll=['首潜成功','节奏达人','海洋探索者']
  const achW=(W-32-16)/3
  achAll.forEach((name,i)=>{
    const earned=profile.achievements.includes(name)
    const ax=16+i*(achW+8), ay=y
    fr(ax,ay,achW,46,'rgba(2,14,34,0.90)',10)
    _c.save();_c.strokeStyle='rgba(118,255,224,0.1)';_c.lineWidth=0.5
    _c.beginPath();_c.roundRect?_c.roundRect(ax,ay,achW,46,10):_c.rect(ax,ay,achW,46)
    _c.stroke();_c.restore()
    _c.save();_c.globalAlpha=earned?1:.35
    txt(i===0?'★':i===1?'⏱':'🔒',ax+achW/2,ay+16,14,earned?(i===0?gold:mint):muted,'center')
    txt(name,ax+achW/2,ay+32,9,earned?white:muted,'center')
    _c.restore()
  })
  y+=62

  // ── CTA 按钮（内容流末尾，不固定底部）──────────────
  y+=8
  pill(W/2,y+27,W-32,54,gold)
  txt('开始潜水',W/2,y+27,17,ink,'center',true)
  reg(16,y,W-32,54,()=>onStart())
  y+=62

  // 底部安全距离
  txt('仅供游戏体验  ·  请保持自然呼吸',W/2,y+10,11,'rgba(196,255,251,0.22)','center')
  y+=28

  // 更新内容总高，供滚动判断
  _contentH = y - top + _scroll
}

let _onStart
function onStart(){ if(_onStart) _onStart(profile.mode) }

module.exports = {
  draw, recordDive, recordExplore,
  setOnStart:(fn)=>{ _onStart=fn },
  hitTest, getMode:()=>profile.mode, profile,
  get _scroll(){ return _scroll },
  set _scroll(v){ _scroll=v },
  get _contentH(){ return _contentH }
}

