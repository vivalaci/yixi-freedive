// 固定画幅，预览与 PNG 使用相同的冻结快门；不包含按钮、身份或分享调用。
const paint=require('./seascape')
const {zone,zones}=require('./ocean')
const width=390,height=520
function compose(c,sprite,p){
  c.save()
  paint(c,{sprite,pad:0,h:height},p)
  const paper='#fff3db',ink='#12344a'
  c.strokeStyle=paper;c.lineWidth=12;c.strokeRect(6,6,378,508)
  c.fillStyle=paper;c.fillRect(0,398,width,122)
  function text(str,x,y,size,color,align='left'){
    c.fillStyle=color;c.font='bold '+size+'px sans-serif'
    c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y)
  }
  c.fillStyle='rgba(4,34,60,.62)';c.fillRect(26,28,122,26)
  text(p.pair?'TWO  /  同行':'ONE  /  海洋手记',87,41,12,paper,'center')
  text('一 息    /    '+p.name,25,435,23,ink)
  const location = p.secret
    ? p.secret
    : p.name === '巨鲸跃浪' ? '海面 · 跃浪'
    : zones[zone(p.depth)]
  text(location + (p.name === '巨鲸跃浪' ? '' : '  ·  ' + Math.floor(p.depth) + ' m'), 26, 473, 15, ink)
  const tag=p.name==='双人纪念'?('最深 '+Math.floor(p.maxDepth||p.depth)+' m'+(p.helped?' · 护送':'')):p.riding?'与鲸同行':'海域探索'
  text(tag,364,473,13,'#26736d','right')
  c.fillStyle='#db9d65';c.fillRect(26,493,338,2)
  c.restore()
}
function png(factory,sprite,p){
  const canvas=factory()
  canvas.width=width*3;canvas.height=height*3
  const c=canvas.getContext('2d')
  c.scale(3,3);compose(c,sprite,p)
  if(!canvas.toDataURL)return null
  const data=canvas.toDataURL('image/png')
  if(typeof data!=='string'||!data.startsWith('data:image/png;base64,iVBOR'))return null
  return data
}
module.exports={compose,png,width,height}
