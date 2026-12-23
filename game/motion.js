const { GOAL, ENTRY, TURN, BEAT } = require('./dive')

const { PI, cos, sin } = Math
const HEIGHT = 1.70

function ease(t) {
  t = Math.max(0, Math.min(1, t))
  return t * t * (3 - 2 * t)
}

// 深度和髋部位移以米计。水面、人物、绳标和底盘共用同一镜头比例。
function pose(s, h) {
  const surface = s.phase === 'ready' || s.phase === 'done'
  const entry = s.phase === 'enter'
  const up = s.phase === 'up'
  const turn = s.phase === 'turn' ? ease(s.elapsed / TURN) : 0
  const u = entry ? s.elapsed / ENTRY : 1
  const depth = entry ? 1.45 * ease((u - 0.34) / 0.66) : s.depth
  const wide = h / 15.4
  const zoom = 1 - ease((depth - 1.45) / 4.75) + ease((depth - 7.1) / 4.9)
  const metre = wide + Math.max(0, Math.min(86, wide * 1.5) - wide) * zoom
  // 镜头超前偏移：角色位于屏幕 40% 高度而非 50%，让目标线提前入画
  const cameraShift = h * 0.10 * ease(Math.min(1, depth / 4))
  const water = 2.27 * metre - (depth > 7.1 ? (metre - wide) * 15.4 : 0) - cameraShift
  const tilt = s.angle * PI / 180
  const down = PI / 2 - tilt
  const reach = surface ? 0 : entry ? ease(u * 3) : up ? ease(depth / 2.1) : 1
  // 水面自然起伏独立于入水判定，折髋时平滑退出。
  const cycle = s.time % 5.6
  const lift = cycle < 2.3 ? ease(cycle / 2.3) : ease((5.6 - cycle) / 3.3)
  const bob = 0.123 - 0.044 * lift + 0.009 * sin(s.time * 2)
  let x = s.x, y, angle, fold = 0
  if (surface || entry) {
    // 折髋后才举腿，肩先入水，髋部略抬再跟着下沉。
    const p = entry ? u : 0
    angle = PI / 2 * ease(p / 0.41) - tilt * ease((p - 0.48) / 0.52)
    fold = angle * (ease((p - 0.28) / 0.42) - 1)
    x = -0.08 * (1 - ease(p))
    y = bob * (1 - ease(p / 0.4)) - 0.068 * sin(PI * ease(p / 0.66)) + depth
  } else if (up) {
    const deep = ease(depth / s.turnDepth)
    x = s.x * 0.2 * deep - 0.08 * (1 - reach)
    angle = -PI / 2 * reach
    y = bob * (1 - reach) + (depth + 0.80 - 2.68 * deep) * reach
  } else {
    angle = down + (PI + tilt) * turn
    fold = -sin(turn * PI) * 1.1
    x *= 1 - turn * 0.8
    // 到底时指尖触线，转身时给长蹼留出空间。
    y = depth - 1.2 * cos(tilt) * ease((depth - 1.45) / (GOAL - 1.45))
    y += turn * (depth - 1.88 - y)
  }
  return { depth, water, metre, x: 195 + x * metre, y: water + y * metre,
    angle, fold, reach, turn, scale: HEIGHT * metre / 170 }
}

// 每次有效点击发起一次交替踢动。不同关节读取稍早的同一动作，停踢后依次收拢。
function stroke(s, delay) {
  if (s.phase === 'up') {
    const t = s.elapsed - delay
    return 0.78 * sin(t * 8.6) * ease(t / 0.32) * ease(s.depth / 2.1)
  }
  if (s.phase !== 'down' && s.phase !== 'turn') return 0
  let value = 0
  for (const k of s.strokes) {
    const u = (s.time - k.at - delay) / BEAT
    if (u > 0 && u < 1) value += sin(2 * PI * u) * k.power
  }
  if (s.phase === 'turn') value *= 1 - ease(s.elapsed / 0.25)
  return Math.max(-1, Math.min(1, value))
}

module.exports = { ease, pose, stroke }
