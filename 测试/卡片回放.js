// 将游戏画布指令交给本机 Pillow 回放，不启动微信，不依赖网络。
const card=require('../game/postcard')
const o=require('../game/ocean')
function recorder(){
  const ops=[]
  const ctx=new Proxy({
    createLinearGradient(){
      const stops=[]
      return {stops,addColorStop:(pos,col)=>stops.push([pos,col])}
    },
    drawImage(sprite,...args){ops.push(['sprite',sprite.ops.slice(),...args])},
    clearRect(){ops.length=0}
  },{
    get:(obj,k)=>obj[k]||((...args)=>ops.push([k,...args])),
    set(obj,k,v){ops.push(['set',k,v]);return true}
  })
  return {ops,width:216,height:216,getContext:()=>ctx}
}
const frames=[]
for(const pair of [false,true]){
  const s=o.begin(pair,()=>.48)
  for(let i=0;i<22000&&s.phase!=='end';i++){
    if(!pair&&o.whaleHere(s)&&s.moving)o.action(s,'move')
    if(pair&&o.caveHere(s)){o.action(s,'invite');o.action(s,'accept')}
    if(s.secret){o.action(s,'photo');o.action(s,'return')}
    if(pair&&s.phase==='home'&&!s.helped)o.action(s,'buddy')
    if(!pair&&s.phase==='breach'&&!s.shots.some(p=>p.name==='巨鲸跃浪'))o.action(s,'photo')
    o.step(s,1/120)
  }
  const book=o.collect({photos:[],items:[]},s)
  for(const p of book.photos){
    if(p.name==='双生鳐')continue
    const c=recorder()
    card.compose(c.getContext(),recorder(),p)
    frames.push([p.name,c.ops])
  }
}
if(frames.length!==3)throw Error('缺少样张')
const result=require('child_process').spawnSync('python',['-B','卡片回放.py'],{
  cwd:__dirname,input:JSON.stringify(frames),encoding:'utf8'})
if(result.status!==0)throw Error(result.stderr||result.error)
console.log(result.stdout)
