const { GOAL, CYCLE, WINDOW, ENTRY, TOLERANCE, LIMIT, timing, pressure } = require('./dive')
const { ease, pose, stroke } = require('./motion')

const TAU = Math.PI * 2
const ink = '#04243c', gold = '#ffda60', mint = '#76ffe0', white = '#f7ffff'
const { sin, cos, PI } = Math
let c

function gradient(top, bottom, stops) {
  const g = c.createLinearGradient(0, top, 0, bottom)
  for (const [at, color] of stops) g.addColorStop(at, color)
  return g
}

function rect(x, y, w, h, color) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}

function disk(x, y, r, color) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.fillStyle = color
  c.fill()
}

function ring(x, y, r, color, width) {
  c.beginPath()
  c.arc(x, y, r, 0, TAU)
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}

function path(color, points, width) {
  c.beginPath()
  c.moveTo(points[0], points[1])
  for (let i = 2; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
  if (width) {
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  } else {
    c.fillStyle = color
    c.fill()
  }
}

function label(str, x, y, size, color, bold = false, align = 'center') {
  c.fillStyle = color
  c.font = (bold ? 'bold ' : '') + size + 'px -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif'
  c.textAlign = align
  c.textBaseline = 'middle'
  c.fillText(str, x, y)
}

function pill(x, y, w, h, color) {
  const r = h / 2, dx = (w - h) / 2
  c.beginPath()
  c.arc(x + dx, y, r, -PI / 2, PI / 2)
  c.arc(x - dx, y, r, PI / 2, PI * 1.5)
  c.closePath()
  c.fillStyle = color
  c.fill()
}

function buoy(x, y, t, scale) {
  c.save()
  c.translate(x, y + sin(t * 2) * 1.6)
  c.scale(scale, scale)
  c.rotate(sin(t * 1.6) * 0.035)
  path(ink, [0, -51, 0, 0], 2.3)
  disk(0, -51, 2.3, '#1e4450')
  path('#ff563e', [1, -49, 13, -47, 29, -49, 29, -30, 13, -28, 1, -30])
  path(white, [1, -49, 7, -48, 29, -35, 29, -30, 24, -30, 1, -44])
  pill(0, -2, 58, 19, gradient(-12, 8, [[0, '#ffdc7b'], [0.3, '#ff9137'], [0.68, '#ff5923'], [1, '#b13723']]))
  for (const side of [-1, 1]) {
    rect(side * 16 - 3, -11, 6, 18, '#21384c')
    rect(side * 16 - 2, -10, 3, 5, '#496078')
  }
  pill(0, 7, 35, 6, '#163c47')
  pill(0, -10, 17, 2, '#ffe7a9')
  c.restore()
}

// 骨架用厘米。髋到头顶 80，髋到脚跟 90；手臂与蹼叶额外计算。
function leg(s, p, side) {
  const near = side === 1
  const suit = near ? '#061831' : '#0c2749'
  const light = near ? '#25ced0' : '#21839f'
  const trim = near ? '#ffe05c' : '#eba72c'
  const flutter = side * (0.045 + 0.035 * (1 - p.reach) * (1 + sin(s.time * 2) * 0.45))
  const thigh = side * stroke(s, 0)
  const calf = side * stroke(s, 0.06)
  const ankle = side * stroke(s, 0.115)
  c.save()
  c.rotate(p.fold - 0.055 * (1 - p.reach) + flutter + thigh * 0.255)
  path(suit, [3,-10,-11,-10,-27,-8,-44,-5,-44,5,-21,8,-6,11,3,10])
  path('#174267', [-6,-9,-24,-7,-39,-4,-26,-4,-13,-5])
  path(light, [-4,8,-20,6,-34,5,-24,7,-8,10])
  c.translate(-44, 0)
  disk(0, 0, 5.3, suit)
  c.rotate(0.038 + Math.max(0, calf - thigh) * 0.37 + Math.max(0, -thigh) * 0.13)
  path(suit, [0,-5,-13,-6.8,-25,-5.3,-43,-3,-43,3,-18,4.9,0,5])
  path('#163959', [-5,-4,-15,-5.5,-34,-2.5,-12,-2])
  path(light, [-6,4,-21,3,-35,2,-19,4.6])
  c.translate(-43, 0)
  c.rotate(-0.07 + (ankle - calf) * 0.24)
  pill(-7, 0, 24, 8.4, suit)
  rect(-6, -4, 3, 8, trim)
  path('#254568', [-8,-3,-17,-2,-21,2,-12,1])
  c.translate(-16, 0)
  // 短段依次跟随脚踝，换向时蹼尖保留上一次的弧度。
  const top = [], bottom = []
  let x = 0, y = 0
  for (let i = 0; i <= 6; i++) {
    if (i) {
      const bend = side * stroke(s, 0.115 + i * 0.025)
      const a = 0.035 + (bend - ankle) * 0.35
      x -= 11.6 * cos(a)
      y -= 11.6 * sin(a)
    }
    const half = 2.4 + i * 0.36
    top.push(x, y - half)
    bottom.unshift(x, y + half)
  }
  path(suit, top.concat([x + 3, y], bottom))
  path(trim, top, 2.3)
  path(light, bottom, 1)
  path(trim, [x + 1,y - 5,x + 9,y - 4,x + 4,y + 3,x + 2,y + 4])
  c.restore()
}

function swimmer(s, p, sprite) {
  // 髋部居中，四周各留 180 cm。固定像素密度，镜头缩放时保持同一套轮廓。
  const main = c
  c = sprite.getContext('2d')
  c.clearRect(0, 0, sprite.width, sprite.height)
  c.lineJoin = c.lineCap = 'round'
  c.save()
  c.translate(sprite.width / 2, sprite.height / 2)
  c.rotate(p.angle)
  c.scale(sprite.width / 360, sprite.width / 360)
  leg(s, p, -1)
  leg(s, p, 1)
  const reach = p.reach
  const suit = '#04162e'
  const skin = '#ffc593'
  // 身体朝向由玩家控制。头略内收，手臂在入水时伸展到耳旁。
  disk(0, 0, 10.5, suit)
  path(suit, [-2,-10,18,-9,42,-13,51,-12,58,-5,56,4,45,12,25,9,0,10])
  path('#12405b', [2,-9,21,-8,45,-12,39,-6,16,-4,9,-6])
  path('#11bcbf', [11,7,21,4,37,1,48,-6,50,2,43,10,28,8])
  path('#6aedef', [1,-10,21,-9,45,-13,32,-10,13,-7])
  rect(4,-10,6,20,'#ffbd2d')
  rect(4,-9,2,14,gold)
  rect(4,0,6,6,ink)
  rect(5,1,4,4,gold)
  path(skin, [53,-6,64,-5,66,5,56,4])
  disk(68,-1,12,suit)
  disk(61,-13,6.7,suit)
  path('#215071', [57,-15,62,-18,66,-15,60,-15])
  path(gold,[58,-9,63,-11],2)
  path(skin,[61,1,67,-1,78,-1,78,7,73,9,71,12,68,9,62,8])
  path('#163652',[61,-8,69,-12,76,-8,79,-3,74,-6,67,-6])
  path('#020f22',[67,-11,70,1,74,5],3)
  pill(73,6,13,9,'#031832')
  pill(73,6,10,6,'#16bbd5')
  path(white,[73,4,76,5],1.5)
  // 远侧手臂前伸，平衡时近侧屈肘把手指送到面镜下方。
  const since = s.time - s.lastClear
  const pinch = Math.max(pressure(s) !== null ? 0.72 : 0, 1 - ease((since - 0.33) / 0.37))
  if (pinch > 0) {
    const elbow = 30 - pinch * 6
    const hand = 25 - pinch * 13
    path(suit, [47,5,elbow,24,62,hand + 5], 9)
    path('#11959c', [47,7,elbow + 3,23,61,hand + 7], 2)
    path(skin, [61,hand + 5,68,hand + 1,70,hand], 5)
  }
  c.translate(50,-4)
  c.rotate(-0.13 + 0.08 * (1 - reach))
  path('#0a2847',[-6,-6,4,-7,17,-5,31,-3,31,4,18,5,3,7,-5,5])
  disk(0,0,7,'#12425c')
  path('#0dc7bf',[-5,-5,2,-6,15,-4,23,-3,7,0,1,5,-4,3])
  path('#88ffef',[-4,-5,2,-6,9,-5],1.3)
  c.translate(30,0)
  c.rotate(0.27 + (1 - reach) * 0.18)
  path('#09223e',[-2,-3,9,-4.3,26,-2.5,26,2.4,6,4,-2,4])
  path('#20989e',[2,3,20,1,8,4])
  rect(20,-3.8,4,7,'#020f23')
  rect(21,-3,2,3,mint)
  path('#d68c61',[25,-2,30,-3,41,0,40,2,29,3,25,2])
  path(skin,[25,-2,29,-3,40,-1,40,1,28,1,25,2])
  c.restore()
  c = main
  const radius = 180 * p.scale
  c.imageSmoothingEnabled = false
  c.drawImage(sprite, p.x - radius, p.y - radius, radius * 2, radius * 2)
}

function pool(v, p, t, image) {
  const { water, metre, depth } = p
  const left = -v.pad, width = 390 + v.pad * 2
  const goal = water + GOAL * metre
  // 底图的水面和目标高度为 2.27 m / 14.27 m，镜头变化时连同刻度一起缩放。
  const height = 15.4 * metre
  const w = Math.max(width, height * 0.56)
  if (image) {
    c.imageSmoothingEnabled = false
    c.drawImage(image, 195 - w / 2, water - 2.27 * metre, w, height + 1)
  } else {
    rect(left, 0, width, v.h, gradient(0, v.h, [[0, '#69dada'], [0.32, '#0582ae'], [1, '#03214d']]))
  }
  // 水色随水层和镜头深度变化，避开人物、绳标与操作层。
  const deep = ease(depth / GOAL)
  rect(left, water, width, height, gradient(water, goal, [
    [0, 'rgba(93,255,227,0.09)'],
    [0.35, 'rgba(0,63,115,0.08)'],
    [1, 'rgba(2,17,61,' + (0.17 + deep * 0.23) + ')']
  ]))
  // 两组错相波纹在池壁上聚散，靠近水面更亮。
  c.save()
  for (let row = 0; row < 8; row++) {
    const base = water + metre * (0.12 + row * 0.42)
    if (base < -metre || base > v.h + metre) continue
    c.globalAlpha = 0.26 * (1 - row / 8)
    for (let i = -5; i <= 5; i++) {
      const a = row * 2.1 + i * 1.6 + t * 0.83
      const x = 195 + width * (i + 0.28 * sin(a)) / 10
      const y = base + metre * 0.06 * cos(a * 2)
      const span = metre * (0.22 + 0.14 * sin(a - t * 1.4))
      path('#bcfff6', [x-span,y+3, x,y, x+span,y+4*cos(a), x,y+1.8])
    }
  }
  c.restore()
  for (let i = 0; i < 6; i++) {
    const x = 195 + w * (-0.31 + 0.09 * i + 0.026 * sin(t * 0.65 + i))
    const end = water + metre * (4.8 + 2.3 * sin(i * 3.8 + t * 0.26))
    const beam = gradient(water, end, [[0, 'rgba(199,255,235,0.14)'], [1, 'rgba(194,255,244,0)']])
    const drift = metre * (1.7 + 0.35 * sin(t * 0.42 + i))
    const edge = x + drift
    path(beam,[x,water,x + 14,water,edge + metre * 0.3,end,edge - metre * 0.3,end])
    path(beam,[x+3,water,x+6,water,edge+9,end,edge-4,end])
  }
  for (let i = 0; i < 54; i++) {
    const z = ((i * 7.81 - t * (0.06 + i % 4 * 0.02)) % GOAL + GOAL) % GOAL
    // 近景浮粒与远景池壁产生视差，停深时仅保留水流漂移。
    const near = i % 4 === 0
    const y = water + (z + (near ? 0.16 : 0) * (z - depth)) * metre
    if (y < water || y > goal) continue
    if (y < 0 || y > v.h) continue
    const r = near ? 1.9 : 1
    rect(4 + i * 137 % 381 + 6 * sin(t + i), y, r, r, 'rgba(182,251,255,0.56)')
  }
  const rope = 195 + metre * 1.28
  const unit = metre / 55
  rect(rope - 1.6, water, 3.2, GOAL * metre, '#1b5872')
  rect(rope - 1.2, water, 2, GOAL * metre, '#e5fff9')
  for (let m = 1; m <= GOAL; m++) {
    const y = water + m * metre
    if (y < 0 || y > v.h + metre) continue
    rect(rope - 1.7, y - 3 * unit, 3.4, 6 * unit, '#102950')
    rect(12, y, m % 3 ? 9 : 16, 2, white)
    if (m % 3 === 0 && m < GOAL) {
      pill(48, y, 36, 19, 'rgba(0,32,65,0.55)')
      label(m + ' m', 48, y, 11, white, true)
    }
  }
  if (water > -16) {
    for (let i = 0; i < 40; i++) {
      rect(i * 43 % 390 + 4 * sin(t + i), water + 3 * sin(i + t * 2), 5 + i % 13, 1.4, 'rgba(255,255,255,0.7)')
    }
    buoy(rope, water, t, unit * 0.78)
  }
  if (goal <= v.h + 20) {
    const opacity = 0.25 + 0.62 * ease((depth - 8) / 3)
    for (let x = 36; x < 360; x += 15) rect(x, goal, 6, 1.5, 'rgba(255,228,99,' + opacity + ')')
    c.save()
    c.translate(rope,goal)
    c.scale(unit,unit)
    pill(0,8,12,12,ink)
    pill(0,2,44,11,'#ad6a1b')
    pill(0,0,44,10,gold)
    rect(-2,-7,4,8,ink)
    c.restore()
    const x = rope + 46
    pill(x,goal - 12,52,23,gold)
    label('12 m',x,goal - 12,14,ink,true)
  }
}

function scene(v, s, p, image) {
  const { x, y, water, metre } = p
  pool(v, p, s.time, image)
  if (s.phase === 'down') {
    for (const sign of [-1, 1]) {
      const edge = 195 + sign * (LIMIT + 0.64) * metre
      const blocked = s.wall === sign
      if (s.x * sign < 0.86 && !blocked) continue
      const color = blocked ? '#ff9a52' : gold
      rect(edge - 1, Math.max(water, 0), 2, GOAL * metre, color)
      if (blocked) {
        // 碰壁回弹：用 sin 函数模拟短暂反弹偏移，0.18 秒内衰减
        const wallAge = s.wall ? (s.time - (s.wallAt || s.time)) : 0
        const bounce = wallAge < 0.18 ? sign * metre * 0.04 * Math.sin(wallAge / 0.18 * Math.PI) : 0
        for (let i = -2; i <= 2; i++) {
          const mid = y + bounce + i * 25
          path(gold, [edge + sign * 2, mid - 7, edge - sign * 6, mid, edge + sign * 2, mid + 7], 3)
        }
      }
    }
    // 倾斜指示：金色粗箭头，明显可见
    if (Math.abs(s.angle) > TOLERANCE) {
      const dir = s.angle > 0 ? 1 : -1
      const ax = x + dir * metre * 0.22
      c.save()
      c.globalAlpha = 0.82 + 0.18 * Math.sin(s.time * 5)
      path(gold, [ax - dir * 18, y, ax + dir * 18, y], 4)
      path(gold, [ax + dir * 6, y - 10, ax + dir * 18, y, ax + dir * 6, y + 10], 4)
      c.restore()
    }
    // 停深漂浮动画：轻微上下起伏，明确传达「等待操作」
    if (s.stoppedAt !== null) {
      const floatAge = s.time - s.stoppedAt
      // 在角色位置绘制淡色光晕表示悬停
      c.save()
      c.globalAlpha = 0.18 + 0.10 * Math.sin(floatAge * Math.PI)
      disk(x, y, metre * 0.55, mint)
      c.restore()
    }
  }
  if (s.phase === 'down' && s.speed > 0 && !s.wall && s.stoppedAt === null) {
    // 蹼尖后方的水纹跟随身体朝向，蹬水后扩散，滑行时消退。
    c.save()
    c.translate(x, y)
    c.rotate(p.angle)
    c.scale(metre, metre)
    for (const kick of s.strokes) {
      const u = (s.time - kick.at - 0.18) / (CYCLE * 0.76)
      if (u <= 0 || u >= 1) continue
      c.globalAlpha = 0.48 * kick.power * sin(PI * u) * ease((p.depth - 1.55) / 0.8)
      for (const side of [-1, 1]) {
        const d = side * (0.12 + 0.36 * u)
        const tail = -1.58 - u * 0.65
        path('#abfff9', [tail+0.23,d*0.6, tail,d, tail-0.2,d*1.06, tail,d*0.93])
      }
    }
    c.restore()
  }
  swimmer(s, p, v.sprite)
  if (s.phase === 'enter') {
    const u = s.elapsed / ENTRY
    // 扩大水花：半径翻倍，粒子数增至 36，消散延长至 u=0.92
    const spread = ease((u - 0.08) / 0.92)
    c.globalAlpha = sin(Math.min(1, spread * 1.4) * PI)
    for (let i = 0; i < 36; i++) {
      const dx = (i % 2 ? -1 : 1) * spread * (20 + 11 * (i % 10))
      rect(x + dx, water + 4 * sin(i + u * 10), 2 + i % 11, 1.8, white)
      const drop = (u - i * 0.014 - 0.16) * 3
      if (drop > 0 && drop < 1) disk(x + dx, water - (7 + i % 16) * sin(PI * drop), 1.6, white)
    }
    // 水花环：入水瞬间扩散的圆弧
    if (u < 0.45) {
      const r = spread * metre * 1.1
      c.globalAlpha = (1 - u / 0.45) * 0.55
      ring(x, water, r, white, 2)
    }
    c.globalAlpha = 1
  }
}

function button(y, text) {
  pill(195, y + 4, 222, 54, 'rgba(0,25,57,0.4)')
  pill(195, y, 222, 54, gold)
  label(text, 195, y, 18, ink, true)
  path(ink, [270, y - 5, 275, y, 270, y + 5], 2.4)
}

function opening(v, s, water) {
  const y = v.top + (water - v.top) * 0.32
  c.save()
  c.shadowColor = '#002140'
  c.shadowBlur = 9
  c.shadowOffsetY = 2
  label('一息自由潜', 195, y - 7, 34, white, true)
  label('F R E E D I V I N G', 195, y + 23, 11, white, true)
  c.restore()
  const mid = water + (v.bottom - water) * 0.57
  const space = Math.min(1, (v.bottom - water) / 475)
  rect(-v.pad, water, 390 + v.pad * 2, v.h - water, gradient(water, v.h, [
    [0, 'rgba(0,25,65,0)'], [0.48, 'rgba(0,26,62,0.35)'], [1,'rgba(0,18,50,0.68)']
  ]))
  // 副标题：字号缩小，紧贴主标题，不独立胶囊
  label('12 米训练池  ·  88 BPM', 195, mid - 85 * space, 12, 'rgba(194,255,250,0.72)', true)
  label('鸭式入水', 195, mid - 63 * space, 32, white, true)
  label('圆点进入黄色区域时，轻点屏幕', 195, mid - 25 * space, 15, white)
  const pos = timing(s)
  // 时机条上移，与下方按钮间距增大
  const line = mid + 14 * space
  pill(195, line, 272, 12, 'rgba(0,29,62,0.6)')
  pill(195, line, 260 * WINDOW, 12, gold)
  for (const x of [105, 150, 240, 285]) rect(x, line - 3, 1.4, 6, '#70b6c5')
  const mark = 195 + 130 * pos
  disk(mark, line, 12, ink)
  disk(mark, line, 9.5, white)
  if (Math.abs(pos) <= WINDOW) ring(mark, line, 16, gold, 2)
  // 按钮：改为边框轮廓样式，降低视觉重量，不与时机条竞争注意力
  // 玩家完成第一次入水后（kicks>0 时 phase 不再是 ready，所以此处 kicks 始终为 0）
  c.save()
  c.globalAlpha = 0.72
  c.beginPath()
  const bw = 222, bh = 54, br = bh / 2
  const bx = 195 - bw / 2, by = mid + 93 * space - bh / 2
  c.arc(bx + br, by + br, br, PI / 2, PI * 1.5)
  c.arc(bx + bw - br, by + br, br, -PI / 2, PI / 2)
  c.closePath()
  c.strokeStyle = gold
  c.lineWidth = 2.5
  c.stroke()
  c.restore()
  label('点击入水', 195, mid + 93 * space, 18, gold, true)
  label('仅供游戏体验  ·  请保持自然呼吸', 195, v.bottom - 13, 12, '#bde6ee')
}

function earTarget(v, s, progress) {
  const { x, y, radius } = v.ear
  const age = s.time - s.lastClear
  if (progress === null) {
    if (age < 0.68) {
      c.save()
      c.globalAlpha = 1 - ease((age - 0.3) / 0.38)
      disk(x, y, 26, gold)
      path(ink, [x-11,y, x-3,y+8, x+12,y-9], 4)
      ring(x, y, 29 + 26 * age, gold, 2)
      c.restore()
    }
    return
  }
  const retry = s.stoppedAt !== null
  const color = retry ? '#ffac57' : gold
  // 首次耳压（clears===0）：收缩速度减半，给新手足够时间理解
  const slowFactor = s.clears === 0 ? 0.5 : 1
  disk(x, y, radius + 2, 'rgba(0,22,53,0.76)')
  ring(x, y, 29 + 21 * (1 - Math.min(1, progress * slowFactor / 0.72)), color, 3)
  disk(x, y, 26, color)
  c.beginPath()
  c.moveTo(x - 11, y - 3)
  c.bezierCurveTo(x - 11,y - 22, x + 19,y - 19, x + 10,y + 1)
  c.bezierCurveTo(x + 4,y + 9, x + 7,y + 16, x - 2,y + 15)
  c.lineTo(x - 6, y + 12)
  c.strokeStyle = ink
  c.lineWidth = 3
  c.stroke()
  path(ink,[x+4,y-4, x+2,y-7, x-3,y-6, x-4,y, x,y+3, x-2,y+6],2.6)
  pill(x,y+62,72,23,ink)
  label(retry ? '再试一次' : '平衡耳压',x,y+62,13,color,true)
}

function active(v, s, depth) {
  const y = v.top + 24
  const down = s.phase === 'down'
  const turn = s.phase === 'turn'
  const entry = s.phase === 'enter'

  // ── 左上：深度 + 三项指标 ──────────────────────────────
  pill(92, y, 154, 46, 'rgba(0,35,65,0.73)')
  label((Math.floor(depth * 10) / 10).toFixed(1), 86, y, 25, white, true, 'right')
  label('m  /  12 m', 91, y + 2, 14, '#aaf4ed', false, 'left')

  // 三项指标小格（舒适度 / 氧气 / 体力），紧贴深度胶囊右侧
  const metricsX = 180
  const metrics = [
    { v: s.comfort,  hi: mint,  lo: '#ff6b6b', label: '舒' },
    { v: s.oxygen,   hi: '#76d4ff', lo: '#ffac57', label: '氧' },
    { v: s.stamina,  hi: '#c8ff76', lo: '#c8ff76', label: '力' },
  ]
  metrics.forEach(({ v: val, hi, lo, label: lbl }, i) => {
    const mx = metricsX + i * 28
    const my = y - 10
    // 外框
    rect(mx, my, 18, 24, 'rgba(0,25,55,0.60)')
    // 填充条（从底部向上）
    const filled = Math.round(val * 24)
    const col = val > 0.45 ? hi : lo
    rect(mx, my + 24 - filled, 18, filled, col)
    // 标签
    label(lbl, mx + 9, my + 30, 9, 'rgba(200,255,250,0.65)', false)
  })

  ring(350, y, 22, 'rgba(255,255,255,0.55)', 1.5)
  disk(350, y, 22, 'rgba(0,35,65,0.88)')
  for (const x of [343, 353]) rect(x, y - 8, 4, 16, white)

  let message
  const age = s.time - s.lastKick
  const skew = Math.abs(s.angle) > TOLERANCE
  const ear = pressure(s)
  const early = s.turnDepth > 0 && s.turnDepth < GOAL
  if (entry) message = skew ? '入水偏斜，准备调姿' : '青圈合拢时轻点，每两拍一次'
  else if (early) message = '未完成平衡，提前返程'
  else if (turn) message = '到达 12 米，自动转身'
  else if (!down) message = '正在返回水面'
  else if (s.stoppedAt !== null) message = '已停深，点右下金圈重试'
  else if (ear !== null) message = '现在点右下金圈平衡耳压'
  else if (s.wall || skew) {
    message = (s.wall ? '碰壁了，' : '') + (s.angle > 0 ? '向左滑动摆正' : '向右滑动摆正')
  } else if (s.time - s.lastClear < 0.68) message = '耳压已平衡'
  else if (s.rapid && age < 0.75) message = '放慢一点，每两拍踢一次'
  else if (!s.kicks) message = '青圈合拢时轻点，每两拍一次'
  else if (!s.speed) message = '滑行结束，轻点补踢'
  else if (age > CYCLE + 0.25) message = '滑行中，跟着青圈补踢'
  else if (s.kicks === 1) message = '轻踢一次，滑行一拍'

  const deep = ease((depth - 7) / 2)
  const lower = v.bottom - 113
  const guideX = 195 - deep * 112

  if ((down || entry) && !skew && !s.wall) {
    const u = s.song % CYCLE / CYCLE
    const pulse = 1 - ease(Math.min(u, 1 - u) / 0.16)
    c.save()
    if (ear !== null) c.globalAlpha = 0.24
    disk(guideX, lower, 24, 'rgba(0,28,59,0.6)')
    disk(guideX, lower, 23, 'rgba(30,242,213,' + 0.65 * pulse + ')')
    ring(guideX, lower, 23, mint, 2.5 + pulse)
    ring(guideX, lower, 23 + (1 - u) * ease(u / 0.12) * 27, mint, 1.8)
    for (const dy of [-6, 2]) path(white, [guideX - 9, lower + dy, guideX, lower + dy + 6, guideX + 9, lower + dy], 2.6)
    c.restore()

    // ── 踢蹼速度条（4 格，节奏圈右侧）──────────────────
    if (down && ear === null) {
      const barX = guideX + 36, barY = lower - 10
      const filled = Math.min(4, Math.round(s.speed / 1.44 * 4))
      for (let i = 0; i < 4; i++) {
        const bx = barX + i * 12
        rect(bx, barY, 9, 20, 'rgba(0,25,55,0.55)')
        if (i < filled) {
          const col = filled <= 1 ? '#ffac57' : filled <= 2 ? gold : filled <= 3 ? mint : '#76ffe0'
          rect(bx + 1, barY + 2, 7, 16, col)
        }
      }
    }
  } else if (down && ear === null) {
    const d = s.angle < 0 ? 1 : -1
    const x = guideX + d * 6 * sin(s.time * 6)
    path(gold, [x - d * 26, lower, x + d * 26, lower], 4)
    path(gold, [x + d * 12, lower - 13, x + d * 26, lower, x + d * 12, lower + 13], 4)
  }

  if (down) earTarget(v, s, ear)

  // ── 碰壁时绘制手势示意图标 ──────────────────────────
  if (down && s.wall) {
    const gestDir = s.wall > 0 ? -1 : 1  // 碰右壁 → 向左滑
    const gx = 195, gy = lower - 55
    c.save()
    c.globalAlpha = 0.72 + 0.18 * sin(s.time * 4)
    // 手掌轮廓（简化圆角矩形）
    disk(gx, gy, 14, 'rgba(0,25,55,0.60)')
    // 手指（三条短线）
    for (let f = -1; f <= 1; f++) {
      path(white, [gx + f * 5, gy - 14, gx + f * 5, gy - 6], 3)
    }
    // 方向箭头
    const ax = gx + gestDir * 32
    path(gold, [gx + gestDir * 18, gy, ax, gy], 3.5)
    path(gold, [ax - gestDir * 10, gy - 8, ax, gy, ax - gestDir * 10, gy + 8], 3.5)
    c.restore()
  }

  if (!message) return
  const hint = depth > 4.9 ? v.top + 82 : v.bottom - 23
  pill(195, hint, message.length * 16 + 44, 40, 'rgba(0,26,54,0.72)')
  label(message, 195, hint, 16, ear !== null || s.wall || (skew && down) ? gold : white, true)
}

function scoreCard(s) {
  // 入水评分（0～25）：角度越小越高
  const entryScore = Math.round(Math.max(0, 25 - s.entryAngle * 1.4))
  // 姿态评分（0～25）：倾斜帧比例
  const skewRatio = s.totalFrames > 0 ? s.skewFrames / s.totalFrames : 0
  const postureScore = Math.round(Math.max(0, 25 - skewRatio * 80))
  // 节奏评分（0～25）：beatMisses 越少越高
  const rhythmScore = Math.max(0, 25 - s.beatMisses * 6)
  // 平衡评分（0～25）：每次完整平衡 +6，提前完成满分
  const earScore = Math.min(25, s.clears * 6 + (s.turnDepth === GOAL ? 1 : 0))
  const total = entryScore + postureScore + rhythmScore + earScore

  // 一条最有帮助的改进建议
  const scores = [
    { score: entryScore, tip: '入水时机再准一点，白点进入黄区时点击' },
    { score: postureScore, tip: '保持身体垂直，倾斜时尽快滑动摆正' },
    { score: rhythmScore, tip: '跟着青圈节奏踢蹼，每两拍一次' },
    { score: earScore, tip: '看到金圈就点，提前完成也算成功' },
  ]
  const worst = scores.reduce((a, b) => a.score <= b.score ? a : b)
  return { entryScore, postureScore, rhythmScore, earScore, total, tip: worst.tip }
}

function overlay(v, s) {
  const y = v.center
  rect(-v.pad, 0, 390 + v.pad * 2, v.h, 'rgba(1,25,51,0.76)')
  if (s.paused) {
    label('已暂停', 195, y - 63, 31, white, true)
    button(y + 18, '继续')
    pill(195, y + 85, 222, 48, 'rgba(255,255,255,0.15)')
    label('重新开始', 195, y + 85, 17, white, true)
  } else {
    const complete = s.turnDepth === GOAL
    const sc = scoreCard(s)
    // 完成状态标题
    if (complete) {
      ring(195, y - 148, 22, mint, 3)
      path(mint, [184, y - 148, 192, y - 140, 207, y - 157], 3.4)
    } else {
      label('未完成平衡，提前返程', 195, y - 142, 15, gold, true)
    }
    label(complete ? '完成 12 米' : '提前返程', 195, y - 112, 32, white, true)

    // 分项评分：四行小格
    const items = [
      { name: '入水', score: sc.entryScore },
      { name: '姿态', score: sc.postureScore },
      { name: '节奏', score: sc.rhythmScore },
      { name: '平衡', score: sc.earScore },
    ]
    items.forEach(({ name, score }, i) => {
      const ix = 195 - 90 + i * 46
      const iy = y - 58
      pill(ix, iy, 40, 46, 'rgba(0,30,60,0.70)')
      label(score.toString(), ix, iy - 8, 22, score >= 20 ? mint : score >= 12 ? gold : '#ff9070', true, 'center')
      label(name, ix, iy + 14, 11, 'rgba(180,240,255,0.75)', false, 'center')
    })
    // 总分
    label(sc.total + ' / 100', 195, y + 2, 28, white, true)

    // 改进建议（一条）
    pill(195, y + 42, 320, 36, 'rgba(0,20,48,0.75)')
    label('· ' + sc.tip, 195, y + 42, 13, '#c4fffb', false, 'center')

    button(y + 100, '再来一次')
  }
}

let _lastScore = null

module.exports = function render(ctx, v, s, image) {
  c = ctx
  c.lineJoin = c.lineCap = 'round'
  const p = pose(s, v.h)
  scene(v, s, p, image)
  if (s.phase === 'ready') {
    opening(v, s, p.water)
    pill(96,v.top+24,160,42,mint)
    label('海域探索  ›',96,v.top+24,16,ink,true)
  }
  else if (s.paused || s.phase === 'done') {
    if (s.phase === 'done') _lastScore = scoreCard(s)
    overlay(v, s)
  }
  else active(v, s, p.depth)
}

module.exports.lastScore = null
Object.defineProperty(module.exports, 'lastScore', { get: () => _lastScore })

// 探索模式共享骨架和逐节蹼叶动画。
module.exports.diver = function(ctx, sprite, shot, x, y, scale) {
  c = ctx
  const moving = Math.min(1, Math.abs(shot.speed))
  swimmer({ phase:'up', time:shot.t, elapsed:shot.t, depth:2.1*moving, lastClear:-10 },
    {x,y:y+3*sin(shot.t*1.14),scale,angle:shot.up?-0.95:0.24+0.52*moving,fold:0,reach:0.85},sprite)
}
