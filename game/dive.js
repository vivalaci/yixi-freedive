// 距离用游戏内的米，时间用秒。角度为正时向屏幕右侧倾斜。
const GOAL = 12
const LIMIT = 1.34
const BEAT = 60 / 88
const CYCLE = 2 * BEAT
const RETRY = 3 * CYCLE
const ASCENT = 1.25
// 基准耳压区间。每局在此基础上加 ±0.3 m 随机扰动。
const BASE_ZONES = [[2.30, 3.95], [4.45, 6.38], [7.10, 9.35], [9.84, 11.85]]
const WINDOW = 0.16
const ENTRY = 1.05
const TURN = 0.85
const TOLERANCE = 5

// 每局生成略有差异的耳压区间（±0.08 m），保持专业规律但避免纯记忆。
function makeZones() {
  return BASE_ZONES.map(([a, b]) => {
    const jitter = (Math.random() - 0.5) * 0.16
    return [+(a + jitter).toFixed(2), +(b + jitter).toFixed(2)]
  })
}

function newDive(fixedZones) {
  return {
    phase: 'ready', time: 0, elapsed: 0, paused: false, x: 0, depth: 0,
    angle: 0, speed: 0, wall: 0, wallAt: -10, kicks: 0, lastKick: -10, rapid: false, strokes: [],
    song: 0, clears: 0, lastClear: -10, stoppedAt: null, turnDepth: 0,
    zones: fixedZones || makeZones(),
    // 三项指标（12 米关卡体力始终 1，不扣减）
    oxygen: 1.0, comfort: 1.0, stamina: 1.0,
    // 分项评分原材料
    entryAngle: 0,         // 入水时的倾斜角度（绝对值，越小越好）
    skewFrames: 0,         // 下潜中倾斜帧数计数（逻辑帧 1/120s）
    totalFrames: 0,        // 下潜总帧数
    beatMisses: 0,         // 节奏落点超时次数
    lastBeatCheck: 0,      // 上次节奏检查时间
  }
}

function timing(s) {
  const p = s.elapsed / 1.8 % 2
  return 1 - 2 * Math.abs(p - 1)
}

function enter(s) {
  if (s.paused || s.phase !== 'ready') return
  const offset = timing(s)
  s.angle = Math.abs(offset) <= WINDOW ? 0 : offset * 30
  s.phase = 'enter'
  s.elapsed = 0
}

function steer(s, dx) {
  if (s.paused || s.phase !== 'down') return
  s.angle = Math.max(-35, Math.min(35, s.angle + dx * 0.38))
  if (Math.abs(s.angle) <= TOLERANCE) s.wall = 0
}

function pressure(s) {
  const zones = s.zones
  if (!zones) return null
  const zone = zones[s.clears]
  if (s.phase !== 'down' || !zone || s.depth < zone[0]) return null
  if (s.stoppedAt !== null) return (s.time - s.stoppedAt) / RETRY
  return (s.depth - zone[0]) / (zone[1] - zone[0])
}

function equalize(s) {
  if (s.paused || pressure(s) === null) return false
  s.lastClear = s.time
  s.clears++
  s.stoppedAt = null
  return true
}

function turn(s) {
  s.turnDepth = s.depth
  s.phase = 'turn'
  s.elapsed = s.speed = 0
  s.stoppedAt = null
}

function kick(s) {
  const gap = s.time - s.lastKick
  if (s.paused || s.phase !== 'down' || s.wall || s.stoppedAt !== null || gap < 0.18) return
  s.rapid = gap < CYCLE * 0.82
  const power = s.rapid ? (gap / CYCLE) ** 2 : 1
  s.speed = Math.min(1.44, s.speed + power)
  // 保留前一脚尚未传到蹼尖的动作，连点时不重置身体姿态。
  s.strokes = s.strokes.filter(k => s.time - k.at < 1)
  s.strokes.push({ at: s.time, power })
  s.lastKick = s.time
  s.kicks++
}

function advance(s, dt) {
  if (s.paused || s.phase === 'done') return
  s.time += dt
  s.elapsed += dt
  if (s.phase !== 'ready') s.song += dt
  if (s.phase === 'enter') {
    if (s.elapsed >= ENTRY) {
      s.phase = 'down'
      s.elapsed = 0
      s.depth = 1.45
      s.speed = 0.64
      s.entryAngle = Math.abs(s.angle)
    }
  } else if (s.phase === 'down' && s.stoppedAt !== null) {
    if (s.time - s.stoppedAt >= RETRY) turn(s)
  } else if (s.phase === 'down') {
    // 氧气随时间消耗，运动时耗更快；舒适度由姿态和节奏驱动
    const moving = s.speed > 0.05
    s.oxygen = Math.max(0, s.oxygen - dt * (moving ? 0.028 : 0.014))
    // 姿态偏斜降低舒适度，摆正后缓慢恢复
    if (Math.abs(s.angle) > TOLERANCE || s.wall) {
      s.comfort = Math.max(0, s.comfort - dt * 0.12)
    } else {
      s.comfort = Math.min(1, s.comfort + dt * 0.06)
    }
    // 节奏统计：每 CYCLE 检查一次，超过 CYCLE*1.6 未踢蹼记一次落点超时
    s.totalFrames++
    if (Math.abs(s.angle) > TOLERANCE) s.skewFrames++
    if (s.kicks > 0 && s.phase === 'down' && !s.stoppedAt) {
      const beatAge = s.time - s.lastBeatCheck
      if (beatAge >= CYCLE) {
        const kickAge = s.time - s.lastKick
        if (kickAge > CYCLE * 1.6) s.beatMisses++
        s.lastBeatCheck = s.time
      }
    }
    if (s.speed > 0) {
      const angle = s.angle * Math.PI / 180
      const next = Math.max(0, s.speed - (0.18 + 0.30 * s.speed) * dt)
      const distance = (s.speed + next) * 0.5 * dt
      const dx = Math.sin(angle) * distance
      const dy = Math.cos(angle) * distance
      const wallAt = Math.abs(s.angle) > TOLERANCE && dx ?
        (Math.sign(dx) * LIMIT - s.x) / dx : Infinity
      const goalAt = (GOAL - s.depth) / dy
      const zone = s.zones[s.clears]
      const stopAt = zone ? Math.max(0, zone[1] - s.depth) / dy : Infinity
      const fraction = Math.min(1, wallAt, goalAt, stopAt)
      s.x = Math.max(-LIMIT, Math.min(LIMIT, s.x + dx * fraction))
      s.depth += dy * fraction
      s.speed = next
      if (wallAt <= fraction) {
        s.wall = Math.sign(dx)
        s.wallAt = s.time
        s.speed = 0
      }
      if (stopAt <= fraction) {
        s.depth = zone[1]
        s.stoppedAt = s.time
        s.speed = 0
      } else if (goalAt <= fraction) {
        s.depth = GOAL
        turn(s)
      }
    }
  } else if (s.phase === 'turn' && s.elapsed >= TURN) {
    s.phase = 'up'
    s.elapsed = 0
  } else if (s.phase === 'up') {
    const easeIn = Math.min(1, s.elapsed / 0.3)
    const speed = ASCENT * easeIn * easeIn
    s.depth = Math.max(0, s.turnDepth - (s.elapsed * speed * 0.5 + Math.max(0, s.elapsed - 0.3) * ASCENT * 0.5))
    if (s.depth === 0) {
      s.phase = 'done'
      s.elapsed = 0
    }
  }
}

module.exports = { GOAL, LIMIT, BEAT, CYCLE, RETRY, WINDOW, ENTRY, TURN, TOLERANCE,
  newDive, makeZones, timing, enter, steer, kick, advance, pressure, equalize }
