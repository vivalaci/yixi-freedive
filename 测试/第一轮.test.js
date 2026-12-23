// 在“潜水小游戏”目录运行 node --test 测试/第一轮.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const d = require('../game/dive')
const { pose, stroke } = require('../game/motion')

function frames(s, n) {
  for (let i = 0; i < n; i++) d.advance(s, 1 / 120)
}

function start(at = 108) {
  const s = d.newDive()
  frames(s, at)
  d.enter(s)
  frames(s, 135)
  assert.equal(s.phase, 'down')
  return s
}

test('水面先折髋再举腿，镜头远近保持身高与水深比例', () => {
  const s = d.newDive()
  frames(s, 108)
  d.enter(s)
  frames(s, 43)
  const folded = pose(s, 844)
  assert.ok(folded.angle > 1.25 && Math.abs(folded.angle + folded.fold) < 0.15)
  frames(s, 50)
  const vertical = pose(s, 844)
  assert.ok(Math.abs(vertical.fold) < 0.01 && Math.abs(vertical.angle - Math.PI / 2) < 0.01)
  for (const h of [640, 844, 960]) {
    for (const depth of [1.45, 6.5, 12]) {
      const p = pose({ ...s, phase: 'down', depth }, h)
      assert.ok(Math.abs(170 * p.scale / (d.GOAL * p.metre) - 1.7 / 12) < 1e-8)
      if (depth === 12) assert.ok(Math.abs(p.y + 120 * p.scale - p.water - 12 * p.metre) < 0.01)
    }
  }
})

test('踢蹼由髋部带动，连点接续，停踢后蹼尖最后回正', () => {
  const s = start()
  d.kick(s)
  frames(s, 10)
  assert.ok(stroke(s, 0) > 0)
  assert.equal(stroke(s, 0.115), 0)
  frames(s, 20)
  const before = stroke(s, 0)
  d.kick(s)
  assert.equal(s.kicks, 2)
  assert.equal(stroke(s, 0), before)
  frames(s, 32)
  assert.ok(stroke(s, 0) < 0)
  frames(s, 60)
  assert.equal(stroke(s, 0), 0)
  assert.ok(stroke(s, 0.265) < 0)
  frames(s, 30)
  assert.equal(stroke(s, 0.265), 0)
})

test('早、准、晚入水，调姿后保持角度，停踢耗尽余速', () => {
  const s = start(48)
  assert.ok(s.angle < 0)
  assert.equal(start().angle, 0)
  assert.ok(start(168).angle > 0)
  d.steer(s, 20)
  const angle = s.angle
  frames(s, 360)
  assert.equal(s.angle, angle)
  assert.equal(s.speed, 0)
  const depth = s.depth
  frames(s, 240)
  assert.equal(s.depth, depth)
})

test('左右两侧碰壁均停深，乱点无效，摆正后才可继续', () => {
  for (const side of [-1, 1]) {
    const s = start()
    d.steer(s, side * 95)
    for (let i = 0; i < 5; i++) {
      d.kick(s)
      frames(s, 80)
    }
    assert.equal(s.wall, side)
    const depth = s.depth
    d.kick(s)
    frames(s, 120)
    assert.equal(s.depth, depth)
    assert.equal(s.x, side * d.LIMIT)
    d.steer(s, -side * 92)
    assert.equal(s.wall, 0)
    d.kick(s)
    frames(s, 60)
    assert.ok(s.depth > depth)
  }
})

test('一帧内先触壁则停深，先到目标则转身', () => {
  for (const first of ['wall', 'goal']) {
    const s = start()
    Object.assign(s, { clears: 4, angle: 30, speed: 2, depth: 11.99, x: d.LIMIT - (first === 'wall' ? 0.001 : 0.007) })
    frames(s, 1)
    assert.equal(s.phase, first === 'wall' ? 'down' : 'turn')
    assert.equal(s.wall, first === 'wall' ? 1 : 0)
  }
})

test('同样时长内盲目连点比两拍一踢前进得少，点击不重置节拍', () => {
  const fast = start(), regular = start()
  assert.equal(d.CYCLE, 120 / 88)
  for (let i = 0; i < 960; i++) {
    d.equalize(fast)
    d.equalize(regular)
    if (!(i % 24)) d.kick(fast)
    if (!(i % 164)) d.kick(regular)
    frames(fast, 1)
    frames(regular, 1)
  }
  assert.ok(fast.kicks > regular.kicks && fast.depth < regular.depth)
  assert.equal(fast.song, regular.song)
})

test('按重拍交替踢蹼与平衡，12～16 秒到达，回到水面约 25 秒', () => {
  const s = start()
  let slot = 1
  while (s.phase === 'down' && s.song < 17) {
    if (s.song >= slot * d.CYCLE) {
      if (!d.equalize(s)) d.kick(s)
      slot++
    }
    frames(s, 1)
  }
  assert.equal(s.phase, 'turn')
  assert.equal(s.turnDepth, 12)
  assert.ok(s.song >= 12 && s.song <= 16)
  assert.equal(s.clears, 4)
  assert.equal(s.kicks, 6)
  frames(s, 1500)
  assert.equal(s.phase, 'done')
  assert.ok(s.song >= 25 && s.song <= 30)
})

test('滑行中可提前平衡，不会附带踢蹼，也不能预消除下一次', () => {
  const s = start()
  assert.equal(d.equalize(s), false)
  d.kick(s)
  frames(s, 165)
  assert.ok(s.speed > 0 && d.pressure(s) !== null)
  const speed = s.speed
  assert.ok(d.equalize(s))
  assert.equal(s.speed, speed)
  assert.equal(s.kicks, 1)
  assert.equal(d.equalize(s), false)
  frames(s, 45)
  assert.ok(s.speed > 0)
})

test('漏掉平衡会停深，暂停不扣重试时间，补救后可以继续', () => {
  const s = start()
  frames(s, 30)
  d.kick(s)
  frames(s, 520)
  assert.notEqual(s.stoppedAt, null)
  const depth = s.depth
  d.kick(s)
  frames(s, 100)
  assert.equal(s.depth, depth)
  s.paused = true
  const progress = d.pressure(s)
  frames(s, 900)
  assert.equal(d.pressure(s), progress)
  assert.equal(d.equalize(s), false)
  s.paused = false
  assert.ok(d.equalize(s))
  d.kick(s)
  frames(s, 30)
  assert.ok(s.depth > depth)
})

test('最后一次阻挡优先于触底，重试超时从实际深度提前返程', () => {
  const s = start()
  Object.assign(s, { clears: 3, depth: 11.84, speed: 1.4 })
  d.advance(s, 0.25)
  assert.ok(s.depth < 12 && s.stoppedAt !== null)
  const depth = s.depth
  frames(s, Math.ceil(d.RETRY * 120) + 1)
  assert.equal(s.phase, 'turn')
  assert.equal(s.turnDepth, depth)
  assert.equal(d.pressure(s), null)
  frames(s, 128)
  assert.ok(s.depth < depth)
  frames(s, 1200)
  assert.equal(s.phase, 'done')
  assert.equal(s.clears, 3)
})

test('平衡与碰壁独立，解决其中一项仍不能越过另一项', () => {
  for (const first of ['ear','wall']) {
    const s = start()
    Object.assign(s,{ wall: 1, angle: 15, speed: 0, depth: 3.95, stoppedAt: s.time })
    if (first === 'ear') d.equalize(s)
    else d.steer(s, -40)
    d.kick(s)
    frames(s, 60)
    assert.equal(s.depth, 3.95)
    if (first === 'ear') d.steer(s, -40)
    else d.equalize(s)
    d.kick(s)
    frames(s, 60)
    assert.ok(s.depth > 3.95)
  }
})

for (const scenario of ['滑到目标', '余速不足再补踢', '持续踢到目标']) {
  test(scenario + '，只返程一次，水面停止且可重来', () => {
    const s = start()
    Object.assign(s, { clears: 4, depth: 10.95, speed: scenario === '余速不足再补踢' ? 0.22 : 1 })
    if (scenario === '余速不足再补踢') {
      frames(s, 240)
      assert.equal(s.speed, 0)
      assert.equal(s.phase, 'down')
      assert.ok(s.depth < d.GOAL)
      d.kick(s)
    }
    if (scenario === '持续踢到目标') d.kick(s)
    for (let i = 0; i < 300 && s.phase === 'down'; i++) frames(s, 1)
    assert.equal(s.phase, 'turn')
    assert.equal(s.depth, 12)
    const kicks = s.kicks
    frames(s, 120)
    assert.equal(s.phase, 'up')
    d.kick(s)
    frames(s, 1250)
    assert.equal(s.phase, 'done')
    assert.equal(s.depth, 0)
    assert.equal(s.kicks, kicks)
    assert.equal(d.newDive().kicks, 0)
  })
}

// 使用真实入口和触摸回调，仅替换微信宿主与绘图，固定模拟帧率。
function play(fps, withAudio = false) {
  const handlers = {}
  const sounds = []
  let now = 1000, draw, s
  const wx = {
    createImage: () => ({}),
    createCanvas: () => ({ getContext: () => ({ setTransform() {} }) }),
    getWindowInfo: () => ({ windowWidth: 390, windowHeight: 844, pixelRatio: 2 })
  }
  if (withAudio) wx.createInnerAudioContext = () => {
    const track = {
      plays: 0, currentTime: 0, playing: false, onError() {},
      play() { this.playing = true; this.plays++ },
      pause() { this.playing = false },
      stop() { this.playing = false; this.currentTime = 0 }
    }
    sounds.push(track)
    return track
  }
  for (const key of ['TouchStart', 'TouchMove', 'TouchEnd', 'TouchCancel', 'Hide', 'Show']) {
    wx['on' + key] = callback => { handlers[key] = callback }
  }
  const loop = seconds => {
    for (let i = 0; i < seconds * fps; i++) {
      now += 1000 / fps
      draw()
    }
  }
  vm.runInNewContext(fs.readFileSync(require.resolve('../game/game.js'), 'utf8'), {
    wx, Date: { now: () => now }, requestAnimationFrame: fn => { draw = fn },
    require: name => name === './dive' ? d : (ctx, view, state) => { s = state }
  })
  const touch = (key, x, y) => handlers['Touch' + key]({ changedTouches: [{ identifier: 1, clientX: x, clientY: y }] })
  const tap = (x, y) => { touch('Start', x, y); touch('End', x, y) }
  loop(0.9)
  tap(195, 650)
  loop(1.2)
  if (withAudio) {
    assert.ok(sounds[0].playing && sounds[0].loop)
    sounds[0].currentTime = 1.04
    loop(1 / fps)
    assert.equal(s.song, 1.04)
  }
  touch('Start', 140, 380)
  touch('Move', 180, 380)
  touch('End', 140, 380)
  assert.equal(s.kicks, 0)
  assert.equal(s.angle, 0)
  tap(195, 500)
  loop(0.5)
  assert.equal(s.kicks, 1)
  const depth = s.depth
  handlers.Hide()
  if (withAudio) assert.ok(!sounds[0].playing)
  now += 60000
  handlers.Show()
  loop(1)
  assert.equal(s.depth, depth)
  assert.ok(s.paused)
  tap(195, 446)
  assert.ok(!s.paused)
  if (withAudio) assert.ok(sounds[0].playing)
  loop(0.5)
  assert.notEqual(d.pressure(s), null)
  touch('Start', 318, 717)
  assert.equal(s.clears, 1)
  touch('Move', 260, 720)
  touch('End', 260, 720)
  tap(318, 717)
  assert.equal(s.kicks, 1)
  assert.equal(s.angle, 0)
  for (let i = 0; i < 16 && s.phase === 'down'; i++) {
    loop(1.36)
    if (d.pressure(s) !== null) tap(318, 717)
    else tap(195, 500)
  }
  assert.equal(s.turnDepth, 12)
  assert.equal(s.clears, 4)
  loop(11)
  assert.equal(s.phase, 'done')
  if (withAudio) {
    assert.equal(sounds[1].plays, 4)
    assert.ok(!sounds[0].playing)
  }
  tap(195, 512)
  loop(0.1)
  assert.equal(s.phase, 'ready')
  return depth
}

test('入口触摸、滑动不误踢、后台暂停与重开，30/60 帧进度相符', () => {
  assert.ok(Math.abs(play(30) - play(60)) < 0.025)
})

test('音频播放头校准节拍，后台静音，四次平衡各发声一次', () => {
  play(60, true)
})
