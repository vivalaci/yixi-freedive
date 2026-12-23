const dive = require('./dive')
const render = require('./render')

// home 在测试沙盒中可能被 mock，做防御检查
let home
try { home = require('./home') } catch(e) { home = null }
const homeOk = home && typeof home.setOnStart === 'function'

const canvas = wx.createCanvas()
const ctx = canvas.getContext('2d')
const sprite = wx.createCanvas()
sprite.width = sprite.height = 216
const pool = wx.createImage()
let backdrop
pool.onload = () => { backdrop = pool }
pool.onerror = err => console.warn('训练池背景未载入，使用水色背景', err)
pool.src = 'pool.png'

// 场景：'home' | 'train' | 'explore'
let scene = 'home'
let state = dive.newDive()
let view, finger, last, remainder = 0
let hidden = false
let voyage
let heard = 0
// 主界面滚动
let homeScrollY = 0, homeTouchStartY = 0, homeScrolling = false

function sound(src, loop) {
  if (!wx.createInnerAudioContext) return null
  const audio = wx.createInnerAudioContext()
  audio.loop = loop
  audio.onError(err => console.warn('音频播放失败', src, err))
  audio.src = src
  return audio
}

const music = sound('tide88.mp3', true)
const chime = sound('equalized.wav', false)

function pause() {
  finger = null
  state.paused = true
  if (music) music.pause()
  if (chime) chime.stop()
}

function restartTrain() {
  if (music) music.stop()
  if (chime) chime.stop()
  heard = 0
  state = dive.newDive()
}

function goHome() {
  scene = 'home'
  if (music) music.stop()
  if (chime) chime.stop()
  heard = 0
  state = dive.newDive()
  if (voyage) { voyage = null }
}

// 主界面「开始潜水」回调
if (homeOk) {
  home.setOnStart((mode) => {
    if (mode === 0) {
      scene = 'train'
      state = dive.newDive()
    } else if (mode === 1) {
      scene = 'explore'
      if (!voyage) voyage = require('./voyage')
    }
  })
} else {
  // 测试环境：直接进训练模式
  scene = 'train'
}

function resize() {
  const win = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync()
  const w = win.windowWidth, h = win.windowHeight
  const pixel = Math.min(win.pixelRatio || 1, 3)
  const scale = Math.min(w / 390, h / 640)
  canvas.width = Math.round(w * pixel)
  canvas.height = Math.round(h * pixel)
  const offset = (w - 390 * scale) / 2
  ctx.setTransform(pixel * scale, 0, 0, pixel * scale, pixel * offset, 0)
  const safe = win.safeArea
  const menu = wx.getMenuButtonBoundingClientRect && wx.getMenuButtonBoundingClientRect()
  const top = Math.max(16, safe ? safe.top : 0, menu ? menu.bottom : 0) / scale + 10
  const bottom = Math.min(h, safe ? safe.bottom : h) / scale - 14
  view = { top, bottom, scale, offset, sprite, h: h / scale, pad: offset / scale,
    center: (top + bottom) / 2, ear: { x: 318, y: bottom - 113, radius: 51 } }
  finger = null
}

function position(touch) {
  return { x: (touch.clientX - view.offset) / view.scale, y: touch.clientY / view.scale }
}

function start(e) {
  if (hidden || finger) return
  const t = e.changedTouches[0]
  const p = position(t)

  // ── 主界面 ───────────────────────────────────────────
  if (scene === 'home') {
    homeTouchStartY = p.y
    homeScrolling = false
    // touchStart 时先记录起点，touchEnd 才判定点击（避免滑动误触）
    // 实际点击判定在 touchEnd 通过 homeScrolling===false 确认
    return
  }

  // ── 探索模式 ─────────────────────────────────────────
  if (scene === 'explore') {
    if (voyage && voyage.active()) {
      if (voyage.tap(p, view)) return
    } else {
      if (voyage && homeOk) {
        home.recordExplore(voyage.getBook ? voyage.getBook() : { photos: [], items: [] })
      }
      goHome()
    }
    return
  }

  // ── 训练模式 ─────────────────────────────────────────
  const vertical = p.y - view.center
  if (state.paused) {
    if (Math.abs(p.x - 195) <= 115) {
      if (Math.abs(vertical - 18) < 28) {
        state.paused = false
        if (music) music.play()
      } else if (Math.abs(vertical - 85) < 26) restartTrain()
    }
  } else if (state.phase === 'done') {
    // 结算屏：再来一次 or 返回主界面
    if (Math.abs(p.x - 195) <= 115 && Math.abs(vertical - 100) < 30) {
      restartTrain()
    } else if (Math.abs(p.x - 195) <= 115 && Math.abs(vertical + 10) < 24) {
      goHome()
    }
  } else if (state.phase === 'ready') {
    dive.enter(state)
    if (music) music.play()
  } else if (p.x >= 320 && p.x < 390 && Math.abs(p.y - view.top - 24) <= 32) {
    pause()
  } else if (state.phase === 'down') {
    const ear = view.ear
    if (Math.hypot(p.x - ear.x, p.y - ear.y) <= ear.radius) {
      if (dive.equalize(state) && chime) {
        chime.stop()
        chime.play()
      }
      return
    }
    finger = { id: t.identifier, x: p.x, y: p.y, lastX: p.x, moved: false }
  }
}

function drag(touch) {
  const p = position(touch)
  if (Math.abs(p.x - finger.x) > 7 || Math.abs(p.y - finger.y) > 7) finger.moved = true
  if (finger.moved) {
    dive.steer(state, p.x - finger.lastX)
    finger.lastX = p.x
  }
}

function updateTouch(e, end) {
  if (scene === 'home') {
    const t = e.changedTouches[0]
    const p = position(t)
    if (!end) {
      if (!homeScrolling && Math.abs(p.y - homeTouchStartY) > 6) homeScrolling = true
      if (homeScrolling && homeOk) {
        const dy = homeTouchStartY - p.y
        home._scroll = Math.max(0, Math.min(home._contentH - view.h + view.top, (home._scroll || 0) + dy * 0.5))
        homeTouchStartY = p.y
      }
    } else {
      // touchEnd：没有滑动才判定点击
      if (!homeScrolling && homeOk) {
        const btn = home.hitTest(p.x, p.y)
        if (btn) btn.fn()
      }
      homeScrolling = false
    }
    return
  }
  if (!finger) return
  for (const touch of e.changedTouches) {
    if (touch.identifier !== finger.id) continue
    drag(touch)
    if (end) {
      if (!finger.moved) dive.kick(state)
      finger = null
    }
    break
  }
}

function frame() {
  const now = Date.now()
  if (!hidden) {
    remainder += last ? Math.min(0.1, Math.max(0, (now - last) / 1000)) : 0

    if (scene === 'home') {
      if (homeOk) home.draw(ctx, view, null, null)
    } else if (scene === 'explore') {
      while (remainder >= 1 / 120) {
        if (voyage && voyage.active()) voyage.tick(1 / 120)
        remainder -= 1 / 120
      }
      if (voyage && voyage.active()) {
        voyage.draw(ctx, view)
      } else {
        goHome()
      }
    } else {
      // 训练模式
      const phase = state.phase
      while (remainder >= 1 / 120) {
        dive.advance(state, 1 / 120)
        remainder -= 1 / 120
      }
      if (music && !state.paused && state.phase !== 'ready') {
        if (state.phase === 'done') {
            if (phase !== 'done') {
              music.stop()
              const sc = render.lastScore
              if (sc && homeOk) home.recordDive(sc, state)
            }
        } else {
          const position = music.currentTime
          if (position > 0 && position !== heard) {
            heard = position
            state.song = position
          }
        }
      }
      if (state.phase !== 'down') finger = null
      render(ctx, view, state, backdrop)
    }
  }
  last = now
  requestAnimationFrame(frame)
}

resize()
if (wx.onWindowResize) wx.onWindowResize(resize)
wx.onTouchStart(start)
wx.onTouchMove(e => updateTouch(e, false))
wx.onTouchEnd(e => updateTouch(e, true))
wx.onTouchCancel(() => { finger = null })
wx.onHide(() => {
  finger = null
  hidden = true
  if (voyage) voyage.pause()
  if (scene === 'train' && state.phase !== 'ready' && state.phase !== 'done') pause()
})
wx.onShow(() => {
  hidden = false
  last = null
})
frame()
