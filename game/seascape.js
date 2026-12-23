const { diver } = require('./render')
const { zone } = require('./ocean')
const colors=['#60e4cd','#138ea5','#175187','#16275b','#271647','#100e32']
const {sin,cos,PI}=Math
// 只依赖快门参数；相册重绘不读取当前航程或随机数。
module.exports=function paint(c,v,p){
  const n=p.animal||p.name
  const {t,depth:d}=p, z=zone(d), h=v.h, w=390+2*v.pad
  const jump=n==='巨鲸跃浪'
  const grad=c.createLinearGradient(0,0,0,h)
  grad.addColorStop(0,jump?'#ffc995':p.secret==='双星湾'?'#096a87':p.secret==='鲸歌庭'?'#593785':p.secret?'#283865':colors[z])
  grad.addColorStop(1,colors[z+1])
  c.fillStyle=grad;c.fillRect(-v.pad,0,w,h)
  function oval(x,y,a,b,col){
    c.save();c.translate(x,y);c.scale(a,b);c.beginPath();c.arc(0,0,1,0,PI*2);c.fillStyle=col;c.fill();c.restore()
  }
  function poly(col,...a){
    c.fillStyle=col;c.beginPath();c.moveTo(a[0],a[1])
    for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1])
    c.fill()
  }
  const glow='#95fff0',dark='#072944',base=h*0.72
  if(jump){
    oval(99,h*.24,44,44,'#fff2c7')
    c.fillStyle='#137a92';c.fillRect(-v.pad,h*.48,w,h*.52)
    for(let i=0;i<40;i++)oval(i*11,h*.48+sin(i+t*3)*4,12,2,'#fff7d9')
  }else{
    for(let i=0;i<7;i++){
      const x=i*90-170+22*sin(t*.42+i)
      poly(z<2?'rgba(220,255,246,.10)':'rgba(166,194,255,.038)',x,0,x+15,0,x+235,h,x+108,h)
    }
    for(let i=0;i<68;i++){
      const y=h*(1-((i*.383+t*.009+d*(i%2?.023:.012))%1))
      oval((i*79)%410-10+9*sin(t*.6+i),y,i%3?1:2,1.4,'rgba(185,255,255,.5)')
    }
    const rock='#09233f'
    if(p.secret==='鲸歌庭'||p.secret==='双星湾'){
      const twin=p.secret==='双星湾'
      for(let j=0;j<3;j++){
        for(let i=0;i<64;i++){
          const x=i*6.5
          const y=h*(.29+.04*j)+22*sin(x*.018+t*.52+j*.55)
          oval(x,y,2,1+sin(i+t)*.7,twin?'#9ffff6':'#eac1ff')
        }
      }
      for(let i=0;i<(twin?2:1);i++){
        const x=twin?130+i*128:195
        for(let j=4;j>=1;j--)oval(x,h*.23,8*j,8*j,'rgba(228,255,250,.18)')
        oval(x,h*.23,9,9,'#feffef')
      }
    }else if(z===0){
      for(let i=0;i<16;i++){
        const x=i*28-12,b=base+26*sin(i),a=24+38*cos(i*4)**2
        const col=i%2?'#f49780':'#ab617e'
        poly(col,x-6,b,x-2,b-a,x+4,b-a,x+6,b)
        for(const k of [-1,1])poly(col,x,b-8,x+17*k,b-a*.64,x+18*k,b-a*.92,x+11*k,b-a*.6,x,b-24)
      }
    }else if(z===1){
      poly(rock,70,base-81,358,base-42,309,base+5,138,base)
      poly(rock,185,base-63,221,base-184,227,base-183,197,base-60)
      poly('rgba(171,214,212,.35)',228,base-172,300,base-79,205,base-94)
      for(let i=0;i<6;i++)oval(133+i*32,base-50+i*4,6,6,'#37758b')
    }else if(z===2){
      for(let i=0;i<5;i++){
        const x=43+70*i,a=base-100-40*cos(i)
        c.fillStyle='#123151';c.fillRect(x,a,26,base-a);c.fillRect(x-7,a,40,10)
        c.fillStyle='#3a6581';c.fillRect(x+4,a+10,3,base-a-10)
      }
    }else if(z===3||p.secret){
      for(let i=0;i<4;i++)oval(275,base,144-i*24,186-i*24,['#233662','#132750','#3c5381','#080f32'][i])
    }else{
      oval(244,base-110,90,90,'#694493');oval(266,base-128,87,87,'#251642')
    }
    poly(rock,-v.pad,base-18,107,base,258,base-14,390+v.pad,base-65,390+v.pad,h,-v.pad,h)
    for(let i=0;i<36;i++)oval(i*13,base-14+19*sin(i),2+sin(t+i),2,z>2?glow:'#468d94')
  }
  function animal(x,y,k){
    c.save();c.translate(x,y);c.scale(k,k)
    const whale=n.includes('鲸'),ray=n.includes('鳐'),turtle=n==='海龟'
    if(jump)c.rotate(.82)
    if(n.includes('水母')){
      for(let j=-3;j<=3;j++)for(let i=0;i<19;i++)oval(j*5+4*sin(i*.33+t*2+j),i*2,1,1.6,'#96dbff')
      oval(0,-5,25,18,'rgba(151,255,247,.69)');oval(-6,-11,10,4,'#edffff')
    }else if(ray){
      if(n==='鲸歌灵鳐'){
        for(let i=0;i<24;i++)oval(28+i*3,5+8*sin(i*.3-t*2),2-i*.06,1.4,'#ffda96')
      }
      const a=36+14*sin(t*2)
      poly('#89c1fd',-28,0,18,-a,12,-5,61,4,12,5,18,a)
      oval(-7,0,20,7,glow)
    }else if(turtle){
      for(const j of [-1,1])oval(-10,14*j,6,15,'#95dcab')
      oval(-26,0,10,7,'#a7e3ac');oval(0,0,23,15,'#377965');oval(-2,-3,17,9,'#79ae71')
    }else{
      const col=whale?'#39698d':n.includes('小丑')?(n.includes('金')?'#ffca51':'#ff7945'):glow
      const f=6*sin(t*2)
      poly(col,9,0,41,-14+f,37,f,41,14+f)
      oval(-2,0,29,12,col);oval(-6,6,22,5,'#c9e9e7')
      if(whale){
        poly('#25557c',-12,4,14,24,5,3)
        if(n.includes('鲨'))for(let i=0;i<14;i++)oval(i*3-20,-5+3*sin(i*5),.9,.9,glow)
      }else if(n.includes('小丑'))for(const j of [-11,7])oval(j,0,3,11,'#fff6df')
    }
    oval(turtle?-30:-20,-2,1.6,1.6,dark)
    c.restore()
  }
  const x=268+18*sin(t*.75),y=h*.395+14*cos(t*1.2)
  if(n==='银色鱼群'||n==='双生鳐'){
    for(let i=0;i<(n==='双生鳐'?2:12);i++)animal(x+40*sin(i*4),y+10*i-30,n==='双生鳐'?1:.42)
  }else if(n!=='双人纪念')animal(jump?205:n==='巨鲸'?308-p.trust*95:x,jump?h*.40+40*cos(t*1.35):y,jump?3.4:n==='巨鲸'?2.2+p.trust:n.includes('鲨')?2.4:1.18)
  if(p.kick && !p.up){
    for(let i=0;i<8;i++)oval(38+4*i, h*.51-70+4*i+sin(t*6+i)*6, 3*p.kick,1,glow)
  }
  diver(c,v.sprite,p,114,h*.51,.51)
  if(p.pair){
    // 两人错开位置：主角偏右偏深，潜伴偏左偏浅，配色区分
    const x2 = p.helped ? 148 : p.waiting ? 170 : 195
    const y2 = h*(p.helped ? .57 : p.waiting ? .44 : .60)
    diver(c,v.sprite,p,x2,y2,.44)
    // 第二潜水员：换浅色调（青绿色调，区别于主角深蓝）
    const x1 = p.helped ? 168 : p.waiting ? 195 : 228
    const y1 = h*(p.helped ? .54 : p.waiting ? .40 : .56)
    // 通过 scale 微调错开层次感
    diver(c,v.sprite,{...p, time: p.t + 0.4},x1,y1,.46)
    if(p.helped)poly('#ffdb89',126,h*.51,128,h*.51,x2,y2,x2-2,y2)
  }
}
