import { START_X, TUNING as T, UNITS_PER_METER } from './config'
import { clamp, createClimber } from './physics'
import { cameraFor, render, viewScale } from './render'
import { createSound } from './sound'
import { STAR, SUMMIT, SUMMIT_METERS, TERRAIN } from './terrain'

export const FALL_METERS = 8
// 스치기만 한 것은 밟은 것으로 보지 않는다.
const STEP_SECONDS = 0.05
// 추락은 몸통이 멈춘 뒤에 거리를 잰다.
const REST_SPEED = 90
const REST_SECONDS = 0.15
const START_AIM = { x: 60, y: 70 }
// 바닥을 화면 어디에 둘지 정한다. 첫 화면에서는 버튼 자리가 나도록 바닥을 위로 올린다.
const GROUND = 0.24
const INTRO_GROUND = 0

const DUST = ['#cbb9a4', '#a8998a', '#e2d6c6']
const DROPS = ['#3ddc97', '#8df0c4']
const ICE = ['#e8f7ff', '#a9dcf5', '#ffffff']
const CONFETTI = ['#ff5a6e', '#ffd166', '#3ddc97', '#7aa7ff', '#ffffff']

// 바위에 살짝 눌려 앉는 만큼(1)을 더해야 100m 턱에서 99m로 보이지 않는다.
const heightOf = (y) => clamp((y - T.SLIME_RADIUS + 1) / UNITS_PER_METER, 0, SUMMIT_METERS)

export function createEngine(canvas, { onFrame, onStart, onReach, onStage, onFall, onClear }) {
  const ctx = canvas.getContext('2d')
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const sound = createSound()
  const size = { w: 0, h: 0 }
  let climber, state, aim, elapsed, started, cleared, camera, shake, particles, touchTime, restTime, reached, stage, peak
  let mouse = null
  let touch = null
  let spots = []
  let paused = false
  let intro = false
  let leftover = 0
  let lastTime = 0
  let frame = 0

  function reset() {
    climber = createClimber()
    state = climber.read()
    aim = { ...START_AIM }
    elapsed = 0
    started = false
    cleared = false
    camera = { x: state.x, y: 0, ground: intro ? INTRO_GROUND : GROUND }
    shake = 0
    particles = []
    touchTime = 0
    restTime = 0
    reached = 0
    stage = 0
    peak = { x: state.x, meters: 0 }
    mouse = null
    touch = null
  }

  function burst(x, y, count, colors, power, life) {
    if (calm) return
    for (let i = 0; i < count && particles.length < 160; i++) {
      const angle = Math.random() * Math.PI
      const speed = power * (0.3 + Math.random() * 0.7)
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 1 + Math.random() * 2.2,
        life: life * (0.5 + Math.random() * 0.5),
        color: colors[i % colors.length],
      })
    }
  }

  function handleImpacts() {
    for (const { part, speed, x, y } of climber.impacts) {
      const isSlime = part === 'slime'
      if (speed < (isSlime ? 130 : 170)) continue
      const power = clamp(speed / (isSlime ? 1000 : 1200), 0, 1)
      sound.hit(part, power)
      burst(x, y, 3 + Math.round(power * 12), DUST, 60 + power * 160, 0.55)
      if (isSlime && speed > 300) burst(x, y, 3 + Math.round(power * 8), DROPS, 120 + power * 160, 0.4)
      if (speed > (isSlime ? 380 : 700)) shake = Math.max(shake, isSlime ? power : power * 0.4)
    }
    climber.impacts.length = 0
    for (const event of climber.events) {
      sound[event]()
      if (event === 'bounce') burst(state.x, state.y - T.SLIME_RADIUS, 12, DROPS, 200, 0.5)
      if (event === 'knock') {
        shake = 0.8
        burst(state.x, state.y, 16, DROPS, 260, 0.6)
      }
      if (event === 'boom') {
        shake = 1
        burst(state.x, state.y, 24, DUST, 300, 0.7)
      }
      if (event === 'warp') burst(state.x, state.y, 24, CONFETTI, 240, 0.7)
      if (event === 'shatter') burst(state.x, state.y - T.SLIME_RADIUS, 22, ICE, 170, 0.7)
    }
    climber.events.length = 0
  }

  function trackProgress(dt) {
    const meters = heightOf(state.y)
    if (meters > peak.meters) peak = { x: state.x, meters }
    touchTime = climber.slimeContact ? touchTime + dt : 0
    if (touchTime >= STEP_SECONDS) {
      if (Math.floor(meters) > reached) {
        reached = Math.floor(meters)
        onReach(reached)
      }
      const next = TERRAIN.stages.findLastIndex(({ y }) => state.y - T.SLIME_RADIUS >= y - 5)
      if (next !== stage) {
        stage = Math.max(0, next)
        onStage(stage)
      }
    }
    const onAltar = touchTime >= STEP_SECONDS && state.y - T.SLIME_RADIUS >= SUMMIT - 5
    const onStar = Math.hypot(state.x - STAR.x, state.y - STAR.y) < STAR.radius + T.SLIME_RADIUS
    if (onAltar || onStar) {
      cleared = true
      touch = null
      onReach(SUMMIT_METERS)
      burst(state.x, state.y, 90, CONFETTI, 460, 1.8)
      onClear(elapsed)
      return
    }
    const slow = Math.hypot(state.vx, state.vy) < REST_SPEED
    restTime = climber.slimeContact && slow ? restTime + dt : 0
    if (restTime < REST_SECONDS) return

    const fall = peak.meters - meters >= FALL_METERS ? peak : null
    peak = { x: state.x, meters }
    if (fall) onFall(fall)
  }

  function readAim() {
    // 첫 화면에서는 슬라임이 뚫어뻥을 머리 위로 흔든다.
    if (intro) {
      const angle = Math.PI / 2 + Math.sin(climber.read().time * 1.6) * 0.8
      aim.x = Math.cos(angle) * 92
      aim.y = Math.sin(angle) * 92
      return
    }
    if (touch || !mouse) return
    const view = cameraFor(size, camera)
    aim.x = view.fromX(mouse.x) - state.x
    aim.y = view.fromY(mouse.y) - state.y
  }

  function advance(dt) {
    if (started && !cleared) elapsed += dt
    for (const p of particles) {
      p.life -= dt
      p.vy -= 620 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    particles = particles.filter((p) => p.life > 0)
    shake = Math.max(0, shake - dt * 3.2)

    leftover += dt
    let steps = 0
    while (leftover >= T.SUBSTEP) {
      leftover -= T.SUBSTEP
      readAim()
      climber.step(aim)
      state = climber.read()
      steps++
      if (!cleared) trackProgress(T.SUBSTEP)
    }
    if (steps) handleImpacts()

    if (!started && Math.abs(state.x - START_X) + Math.abs(state.y - T.SLIME_RADIUS) > 12) {
      started = true
      onStart()
    }

    const slide = climber.headContact ? Math.hypot(state.headVx, state.headVy) : 0
    sound.drive(clamp((slide - 40) / 500, 0, 1), clamp((-state.vy - 320) / 850, 0, 1))
    if (slide > 170 && Math.random() < 0.35) {
      burst(state.headX, state.headY, 1, climber.headOnIce ? ['#e8f7ff'] : DUST, 70, 0.4)
    }

    // 떨어질 때는 화면 밖으로 나가지 않도록 더 빨리 따라간다.
    const follow = state.vy < -450 ? 13 : 6
    camera.x += (state.x - camera.x) * (1 - Math.exp(-6 * dt))
    camera.y += (state.y - camera.y) * (1 - Math.exp(-follow * dt))
  }

  function draw(now) {
    const force = calm ? 0 : shake * shake * T.SHAKE
    render(ctx, size, {
      time: calm ? 0 : now,
      camera,
      shakeX: Math.sin(now * 91) * force,
      shakeY: Math.cos(now * 113) * force,
      spots,
      particles,
      climber: state,
      platforms: climber.platforms,
      slimeContact: climber.slimeContact,
      blink: now % 3.7 < 0.12,
      scared: state.vy < -420,
    })
    onFrame({ meters: heightOf(state.y), elapsed })
  }

  function loop(ms) {
    frame = requestAnimationFrame(loop)
    // 다른 탭에 다녀온 시간은 한꺼번에 계산하지 않는다.
    const dt = clamp((ms - lastTime) / 1000, 0, 0.05)
    lastTime = ms
    if (!size.w || !size.h) return
    const ground = intro ? INTRO_GROUND : GROUND
    camera.ground += (ground - camera.ground) * (calm ? 1 : 1 - Math.exp(-5 * dt))
    if (!paused || (intro && !started && !calm)) advance(dt)
    draw(ms / 1000)
  }

  function resize() {
    const ratio = Math.min(2, window.devicePixelRatio || 1)
    size.w = canvas.clientWidth
    size.h = canvas.clientHeight
    canvas.width = Math.round(size.w * ratio)
    canvas.height = Math.round(size.h * ratio)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  }

  function pointAt(event) {
    const box = canvas.getBoundingClientRect()
    return { x: event.clientX - box.left, y: event.clientY - box.top }
  }

  function onDown(event) {
    if (event.pointerType === 'mouse') {
      if (!paused) mouse = pointAt(event)
      return
    }
    if (paused || cleared || touch) return
    canvas.setPointerCapture?.(event.pointerId)
    mouse = null
    touch = { id: event.pointerId, ...pointAt(event) }
  }
  function onMove(event) {
    if (paused) return
    const point = pointAt(event)
    if (event.pointerType === 'mouse') {
      mouse = point
      return
    }
    if (event.pointerId !== touch?.id) return
    const k = T.TOUCH_SENSITIVITY / viewScale(size)
    aim.x += (point.x - touch.x) * k
    aim.y -= (point.y - touch.y) * k
    const length = Math.hypot(aim.x, aim.y)
    if (length > T.REACH_MAX) {
      aim.x *= T.REACH_MAX / length
      aim.y *= T.REACH_MAX / length
    }
    touch.x = point.x
    touch.y = point.y
  }
  function onUp(event) {
    if (event.pointerId === touch?.id) touch = null
  }

  reset()
  resize()
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onUp)
  const onVisibility = () => sound.setPaused(paused || document.hidden)
  document.addEventListener('visibilitychange', onVisibility)
  // 터치는 손을 뗄 때만 소리를 허용하는 브라우저가 있어 둘 다 듣는다.
  window.addEventListener('pointerdown', sound.unlock)
  window.addEventListener('pointerup', sound.unlock)
  frame = requestAnimationFrame((ms) => {
    lastTime = ms
    loop(ms)
  })

  return {
    restart: reset,
    setPaused(value) {
      paused = value
      if (value) touch = null
      sound.setPaused(value)
    },
    setIntro(value) {
      if (intro && !value) aim = { ...START_AIM }
      intro = value
      if (value) mouse = null
    },
    setMuted: sound.setMuted,
    // 서버의 추락 기록을 높이가 가장 가까운 턱에 붙인다. 같은 턱의 기록은 합친다.
    setSpots(list) {
      const totals = new Map()
      for (const { meters, count } of list) {
        const y = meters * UNITS_PER_METER
        const ledge = TERRAIN.ledges.reduce((a, b) => (Math.abs(b.y - y) < Math.abs(a.y - y) ? b : a))
        totals.set(ledge, (totals.get(ledge) ?? 0) + count)
      }
      spots = [...totals].map(([ledge, count]) => ({ ledge, count }))
    },
    destroy() {
      cancelAnimationFrame(frame)
      observer.disconnect()
      sound.destroy()
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pointerdown', sound.unlock)
      window.removeEventListener('pointerup', sound.unlock)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointercancel', onUp)
    },
  }
}
