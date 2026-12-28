import { TUNING as T, UNITS_PER_METER, WORLD_WIDTH } from './config'
import { PROPS, STAR, SUMMIT, TERRAIN } from './terrain'
import {
  GEYSER, GUST, JELLY, MUSHROOM, NET, PLANK, PLATFORM_HEIGHT, SNOWBALL, SWING, gustAt, snowballAt, swingAt,
} from './gadgets'

const FONT = "Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', 'Malgun Gothic', system-ui, sans-serif"

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toMeters = (units) => units / UNITS_PER_METER
const css = ([r, g, b]) => `rgb(${r | 0} ${g | 0} ${b | 0})`
const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
const clamp01 = (n) => clamp(n, 0, 1)
const smooth = (from, to, n) => {
  const t = clamp01((n - from) / (to - from))
  return t * t * (3 - 2 * t)
}

// 높이(m)별 색. 사이 구간은 섞어서 새벽 → 석양 → 밤 → 별빛으로 이어진다.
const parse = (stops) => stops.map(([meters, ...colors]) => [meters, ...colors.map(rgb)])
const SKY = parse([
  [0, '#5872ae', '#ffd2b0'],
  [20, '#6fa6d6', '#ffe9cc'],
  [42, '#6d559f', '#ff8a5b'],
  [60, '#171f4b', '#5a4a86'],
  [78, '#090d28', '#232352'],
  [100, '#020209', '#160f33'],
])
// 바위, 빛 받는 윗면, 이끼(높은 곳에서는 서리)
const ROCK = parse([
  [0, '#5b5f70', '#b9b3ac', '#6f9a4e'],
  [22, '#75695f', '#d8c6a6', '#83a24c'],
  [42, '#6b4552', '#f0a878', '#8a7d4a'],
  [60, '#30345c', '#8791c4', '#5d8088'],
  [80, '#1f2144', '#7f8cc9', '#a9c4e6'],
  [100, '#191633', '#a99be0', '#d9e6ff'],
])

function colorsAt(stops, meters) {
  let i = 1
  while (i < stops.length - 1 && meters > stops[i][0]) i++
  const [from, ...a] = stops[i - 1]
  const [to, ...b] = stops[i]
  const t = clamp01((meters - from) / (to - from))
  return a.map((color, c) => css(color.map((v, k) => v + (b[c][k] - v) * t)))
}

// 매번 같은 자리에 나오도록 번호로 만드는 고정 난수
const noise = (n) => {
  const value = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
}

const STARS = Array.from({ length: 170 }, (_, i) => ({
  x: noise(i),
  y: noise(i + 200),
  size: 0.6 + noise(i + 400) * 1.3,
  phase: noise(i + 600) * 6.28,
}))
const CLOUDS = Array.from({ length: 11 }, (_, i) => ({
  x: noise(i + 40),
  y: 350 + i * 260 + noise(i + 90) * 120,
  size: 34 + noise(i + 140) * 34,
}))

// 멀리 보이는 산줄기. 오를수록 천천히 아래로 사라진다.
function drawRidges(ctx, view) {
  const { w, h, scale, meters } = view
  for (const [layer, depth, height] of [[0, 0.05, 150], [1, 0.1, 90]]) {
    const base = h * 0.72 + meters * UNITS_PER_METER * scale * depth
    if (base - height * scale > h) continue
    ctx.globalAlpha = 0.28 + layer * 0.2
    ctx.fillStyle = colorsAt(ROCK, meters)[0]
    ctx.beginPath()
    ctx.moveTo(0, h)
    const step = 130 * scale
    const shift = view.x * scale * depth
    for (let i = Math.floor(shift / step); (i - 1) * step - shift <= w; i++) {
      ctx.lineTo(i * step - shift, base - noise(i + layer * 31) * height * scale)
    }
    ctx.lineTo(w, h)
    ctx.fill()
  }
  ctx.globalAlpha = 1
}

function drawSky(ctx, view, time) {
  const { w, h, scale, meters, toY } = view
  const [top, bottom] = colorsAt(SKY, meters)
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, top)
  sky.addColorStop(1, bottom)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)

  const starAlpha = smooth(38, 66, meters)
  if (starAlpha > 0) {
    ctx.fillStyle = '#fff'
    for (const star of STARS) {
      const y = (star.y * h + meters * 5) % h
      ctx.globalAlpha = starAlpha * (0.55 + 0.35 * Math.sin(time * 1.4 + star.phase))
      ctx.fillRect(star.x * w, y, star.size, star.size)
    }
  }

  // 해는 새벽에 낮게 떠 있다가 석양에 가라앉고, 밤에는 달이 뜬다.
  const sunAlpha = 1 - smooth(40, 54, meters)
  if (sunAlpha > 0) {
    ctx.globalAlpha = sunAlpha
    ctx.fillStyle = meters > 26 ? '#ffe0a3' : '#fff6cf'
    ctx.beginPath()
    ctx.arc(w * 0.74, h * (0.3 + Math.abs(meters - 18) * 0.013), 30 * scale, 0, 7)
    ctx.fill()
  }
  const moonAlpha = smooth(52, 66, meters)
  if (moonAlpha > 0) {
    const radius = (26 + smooth(74, 100, meters) * 46) * scale
    const x = w * 0.27
    const y = h * (0.34 - smooth(52, 100, meters) * 0.1)
    ctx.globalAlpha = moonAlpha
    ctx.fillStyle = '#e9e4f7'
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 7)
    ctx.fill()
    ctx.fillStyle = '#cfc6e6'
    for (const [cx, cy, r] of [[-0.35, -0.2, 0.2], [0.25, 0.3, 0.26], [0.35, -0.38, 0.12]]) {
      ctx.beginPath()
      ctx.arc(x + cx * radius, y + cy * radius, r * radius, 0, 7)
      ctx.fill()
    }
  }

  drawRidges(ctx, view)

  const cloudAlpha = 1 - smooth(48, 62, meters)
  if (cloudAlpha > 0) {
    ctx.fillStyle = '#fff'
    ctx.globalAlpha = cloudAlpha * 0.62
    for (const cloud of CLOUDS) {
      const y = toY(cloud.y, 0.6)
      if (y < -90 || y > h + 90) continue
      const x = ((cloud.x * (w + 240) + time * 5) % (w + 240)) - 120
      const r = cloud.size * scale * 0.6
      ctx.beginPath()
      ctx.ellipse(x, y, r * 1.9, r * 0.5, 0, 0, 7)
      ctx.ellipse(x - r * 0.5, y - r * 0.4, r * 0.75, r * 0.6, 0, 0, 7)
      ctx.ellipse(x + r * 0.45, y - r * 0.3, r * 0.6, r * 0.48, 0, 0, 7)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1
}

const RANGE = 80
const inView = (view, x0, x1) => Math.max(x0, x1) > view.leftX - RANGE && Math.min(x0, x1) < view.rightX + RANGE

// 화면에 걸친 바위 덩어리를 하나의 윤곽으로 모은다.
function rockPath(view) {
  const { toX, toY } = view
  const path = new Path2D()
  for (const { points } of TERRAIN.walls) {
    if (!inView(view, points[0].x, points[1].x)) continue
    points.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](toX(p.x), toY(p.y)))
    path.closePath()
  }
  for (const island of visibleIslands(view)) {
    island.top.forEach((p, i) => path[i ? 'lineTo' : 'moveTo'](toX(p.x), toY(p.y)))
    for (let i = island.bottom.length - 1; i >= 0; i--) {
      path.lineTo(toX(island.bottom[i].x), toY(island.bottom[i].y))
    }
    path.closePath()
  }
  return path
}

const visibleIslands = (view) =>
  TERRAIN.islands.filter(
    ({ top, bottom }) =>
      inView(view, top[0].x, top.at(-1).x) &&
      Math.min(...bottom.map((p) => p.y)) < view.topY + RANGE &&
      Math.max(...top.map((p) => p.y)) > view.bottomY - RANGE,
  )

function drawRock(ctx, view) {
  const { h, scale, toX, toY, topY, bottomY, leftX, rightX } = view
  const path = rockPath(view)
  const fill = ctx.createLinearGradient(0, 0, 0, h)
  fill.addColorStop(0, colorsAt(ROCK, toMeters(topY))[0])
  fill.addColorStop(1, colorsAt(ROCK, toMeters(Math.max(0, bottomY)))[0])

  ctx.save()
  ctx.fillStyle = fill
  ctx.fill(path)
  ctx.clip(path)

  // 면마다 밝기를 달리해 쪼개진 바위처럼 보이게 하고 균열을 넣는다.
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (let row = Math.floor(bottomY / 64) - 1; row <= topY / 64 + 1; row++) {
    for (let col = Math.floor(leftX / 150) - 1; col <= rightX / 150 + 1; col++) {
      const n = row * 57 + col * 13
      const x = col * 150 + noise(n) * 70
      const y = row * 64 + noise(n + 1) * 30
      ctx.fillStyle = noise(n + 2) > 0.5 ? 'rgb(255 255 255 / 0.06)' : 'rgb(0 0 0 / 0.1)'
      ctx.beginPath()
      ctx.moveTo(toX(x), toY(y))
      ctx.lineTo(toX(x + 70 + noise(n + 3) * 90), toY(y + 14 + noise(n + 4) * 24))
      ctx.lineTo(toX(x + 90 + noise(n + 5) * 60), toY(y + 60 + noise(n + 6) * 24))
      ctx.lineTo(toX(x - 10 - noise(n + 7) * 40), toY(y + 50 + noise(n + 8) * 24))
      ctx.fill()
      if (noise(n + 9) < 0.45) continue
      let cx = x + noise(n + 10) * 120
      let cy = y + noise(n + 11) * 50
      ctx.beginPath()
      ctx.moveTo(toX(cx), toY(cy))
      for (let k = 1; k <= 4; k++) {
        cx += (noise(n * 7 + k) - 0.42) * 26
        cy -= 7 + noise(n * 11 + k) * 13
        ctx.lineTo(toX(cx), toY(cy))
      }
      ctx.lineWidth = (1 + noise(n + 12) * 1.2) * scale
      ctx.strokeStyle = 'rgb(0 0 0 / 0.26)'
      ctx.stroke()
    }
  }

  const line = (from, to, width, style) => {
    ctx.beginPath()
    ctx.moveTo(toX(from.x), toY(from.y))
    ctx.lineTo(toX(to.x), toY(to.y))
    ctx.lineWidth = width * scale
    ctx.strokeStyle = style
    ctx.stroke()
  }
  ctx.lineCap = 'butt'
  for (const wall of TERRAIN.walls) line(wall.points[1], wall.points[2], 8, 'rgb(255 255 255 / 0.1)')
  line(TERRAIN.walls[1].points[0], TERRAIN.walls[1].points[3], 8, 'rgb(255 255 255 / 0.1)')
  // 윗면은 밝게, 옆면과 아랫면은 어둡게 칠한다.
  for (const { zone, top, bottom } of visibleIslands(view)) {
    const final = TERRAIN.stages[zone].final
    for (let i = 1; i < bottom.length; i++) {
      if (inView(view, bottom[i - 1].x, bottom[i].x)) line(bottom[i - 1], bottom[i], 12, 'rgb(0 0 0 / 0.3)')
    }
    line(top[0], bottom[0], 9, 'rgb(0 0 0 / 0.22)')
    line(top.at(-1), bottom.at(-1), 9, 'rgb(0 0 0 / 0.22)')
    for (let i = 1; i < top.length; i++) {
      const from = top[i - 1]
      const to = top[i]
      if (!inView(view, from.x, to.x)) continue
      const [, light, moss] = colorsAt(ROCK, toMeters(clamp(from.y, 0, SUMMIT)))
      if (from.x === to.x) line(from, to, 8, 'rgb(255 255 255 / 0.14)')
      else if (from.kind === 'ice') {
        line(from, to, 26, '#bfe6f5')
        line(from, to, 8, '#f4fdff')
      } else {
        line(from, to, 12, final ? '#ffd84d' : light)
        drawMoss(ctx, view, from, to, final ? '#fff3b8' : moss)
      }
    }
  }
  ctx.restore()
}

function drawMoss(ctx, view, from, to, color) {
  const { scale, toX, toY } = view
  const width = to.x - from.x
  const count = Math.abs(width) / 8
  ctx.fillStyle = color
  for (let i = 0; i < count; i++) {
    const n = from.x * 0.7 + i * 1.7
    if (noise(n) < 0.42) continue
    const t = (i + noise(n + 3) * 0.7) / count
    ctx.beginPath()
    ctx.ellipse(
      toX(from.x + width * t),
      toY(from.y + (to.y - from.y) * t),
      (4 + noise(n + 5) * 4) * scale,
      (3 + noise(n + 8) * 6) * scale,
      0, 0, 7,
    )
    ctx.fill()
  }
}

// 길이 굽이치므로 구간이 시작되고 꺾이는 곳에 나무 표지판을 세운다.
function drawSigns(ctx, view) {
  const { scale, toX, toY } = view
  for (const { x, y, turn } of TERRAIN.signs) {
    if (!inView(view, x, x) || y > view.topY + RANGE || y < view.bottomY - RANGE) continue
    ctx.save()
    ctx.translate(toX(x), toY(y))
    ctx.scale(scale, scale)
    ctx.fillStyle = '#6b4a2f'
    ctx.fillRect(-2.5, -44, 5, 44)
    ctx.translate(0, -48)
    ctx.fillStyle = '#c08a55'
    ctx.strokeStyle = '#4a321f'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(-20, -14, 40, 28, 4)
    ctx.fill()
    ctx.stroke()
    ctx.rotate(-turn)
    ctx.strokeStyle = '#fff6e6'
    ctx.lineWidth = 3.4
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(-9, 0)
    ctx.lineTo(9, 0)
    ctx.moveTo(3, -6)
    ctx.lineTo(9, 0)
    ctx.lineTo(3, 6)
    ctx.stroke()
    ctx.restore()
  }
}

// 단계마다 다른 풀, 꽃, 수정을 평지에 놓는다. 부딪히지 않는 장식이다.
const OCCUPIED = [
  ...TERRAIN.signs.map(({ x, y }) => ({ x, y, reach: 45 })),
  ...TERRAIN.gadgets.map(({ x, y, width }) => ({ x, y, reach: width / 2 })),
  ...TERRAIN.platforms.filter(({ type }) => type === 'lift').map(({ x, y, w }) => ({ x, y: y - 4, reach: w / 2 })),
]

function drawPlants(ctx, view) {
  const { scale, toX, toY } = view
  for (const [i, { zone, left, right, y }] of TERRAIN.ledges.entries()) {
    if (right - left < 90 || !inView(view, left, right) || y > view.topY + 90 || y < view.bottomY - 20) continue
    for (let n = 0; n < (right - left) / 75; n++) {
      const seed = i * 13 + n * 7
      if (noise(seed) < 0.35) continue
      const size = 0.7 + noise(seed + 2) * 0.6
      const x = left + 24 + noise(seed + 1) * (right - left - 48)
      if (OCCUPIED.some((spot) => Math.abs(spot.x - x) < spot.reach && Math.abs(spot.y - y) < 5)) continue
      ctx.save()
      ctx.translate(toX(x), toY(y))
      ctx.scale(scale * size, scale * size)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.lineWidth = 2
      if (zone < 2) {
        // 꽃과 풀
        ctx.strokeStyle = '#4f8a45'
        for (const lean of [-6, 0, 6]) {
          ctx.beginPath()
          ctx.moveTo(0, 0)
          ctx.quadraticCurveTo(lean * 0.3, -10, lean, lean ? -13 : -20)
          ctx.stroke()
        }
        ctx.fillStyle = ['#ff8fa3', '#ffd166', '#ffffff'][seed % 3]
        for (let petal = 0; petal < 5; petal++) {
          ctx.beginPath()
          ctx.arc(Math.cos(petal * 1.257) * 4, -22 + Math.sin(petal * 1.257) * 4, 3, 0, 7)
          ctx.fill()
        }
        ctx.fillStyle = '#e07a2f'
        ctx.beginPath()
        ctx.arc(0, -22, 2.4, 0, 7)
        ctx.fill()
      } else if (zone === 2) {
        // 단풍나무
        ctx.strokeStyle = '#5b3a2a'
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.lineTo(0, -36)
        ctx.stroke()
        ctx.fillStyle = seed % 2 ? '#d9622b' : '#c2452d'
        for (const [cx, cy, r] of [[-12, -42, 13], [12, -44, 14], [0, -57, 15]]) {
          ctx.beginPath()
          ctx.arc(cx, cy, r, 0, 7)
          ctx.fill()
        }
      } else {
        // 얼음 수정, 별빛 수정
        ctx.fillStyle = zone === 3 ? '#9fdcf7' : zone === 4 ? '#b79bff' : '#ffe27a'
        ctx.globalAlpha = 0.8
        for (const [cx, w, h] of [[-9, 5, 17], [0, 7, 32], [9, 5, 21]]) {
          ctx.beginPath()
          ctx.moveTo(cx - w, 0)
          ctx.lineTo(cx - w * 0.8, -h * 0.7)
          ctx.lineTo(cx, -h)
          ctx.lineTo(cx + w * 0.8, -h * 0.7)
          ctx.lineTo(cx + w, 0)
          ctx.fill()
        }
      }
      ctx.restore()
    }
  }
}

// 조형물의 부딪히는 모양을 그대로 따라 그린다.
function propPath(ctx, points) {
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, -y)
  ctx.closePath()
}

function fillProp(ctx, type, fill, stroke) {
  ctx.fillStyle = fill
  ctx.strokeStyle = stroke
  ctx.lineWidth = 2.5
  for (const points of PROPS[type]) {
    propPath(ctx, points)
    ctx.fill()
    ctx.stroke()
  }
}

function strokeLines(ctx, lines) {
  ctx.beginPath()
  for (const [x0, y0, x1, y1] of lines) {
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
  }
  ctx.stroke()
}

function dot(ctx, x, y, r) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, 7)
  ctx.fill()
}

const GADGETS = {
  log(ctx) {
    fillProp(ctx, 'log', '#d9a066', '#5b3a1e')
    ctx.lineWidth = 2
    for (const r of [18, 11, 4]) {
      ctx.beginPath()
      ctx.arc(0, -16, r, 0, 7)
      ctx.stroke()
    }
  },
  stump(ctx) {
    fillProp(ctx, 'stump', '#9a6a3f', '#4c2f18')
    strokeLines(ctx, [[-22, -30, -27, 0], [-6, -34, -5, -8], [12, -26, 16, 2], [25, -32, 29, -14]])
    ctx.fillStyle = '#e3b983'
    ctx.beginPath()
    ctx.ellipse(0, -46, 32, 6, 0, 0, 7)
    ctx.fill()
    ctx.stroke()
  },
  column(ctx) {
    fillProp(ctx, 'column', '#d8cdbb', '#7a6b5a')
    ctx.lineWidth = 1.6
    strokeLines(ctx, [[-50, -26, 50, -26], [-50, -17, 50, -17], [-50, -8, 50, -8], [-52, -34, -52, 0], [52, -34, 52, 0]])
  },
  snowman(ctx) {
    fillProp(ctx, 'snowman', '#f4fbff', '#7fa6c4')
    ctx.fillStyle = '#26364a'
    for (const [x, y] of [[-6, -60], [6, -60], [0, -28], [0, -16]]) dot(ctx, x, y, 2.4)
    ctx.fillStyle = '#ff8a3d'
    ctx.beginPath()
    ctx.moveTo(0, -57)
    ctx.lineTo(15, -53)
    ctx.lineTo(0, -51)
    ctx.fill()
    ctx.strokeStyle = '#e4486a'
    ctx.lineWidth = 6
    strokeLines(ctx, [[-14, -42, 14, -42], [10, -42, 14, -26]])
  },
  gem(ctx) {
    fillProp(ctx, 'gem', '#8f7bff', '#3d2f8f')
    ctx.fillStyle = 'rgb(255 255 255 / 0.28)'
    ctx.beginPath()
    ctx.moveTo(-30, -40)
    ctx.lineTo(14, -62)
    ctx.lineTo(2, -30)
    ctx.fill()
    ctx.lineWidth = 1.6
    strokeLines(ctx, [[2, -30, -30, -40], [2, -30, 14, -62], [2, -30, 40, -26], [2, -30, -4, 0]])
  },
  jelly(ctx, g, time) {
    const half = g.width / 2 - 4
    const wobble = Math.sin(time * 5) * 2
    ctx.fillStyle = 'rgb(255 122 196 / 0.85)'
    ctx.strokeStyle = '#a62f74'
    ctx.beginPath()
    ctx.moveTo(-half, 2)
    ctx.quadraticCurveTo(-half - 2, -JELLY.height - 4 + wobble, -half + 18, -JELLY.height - 4 + wobble)
    ctx.quadraticCurveTo(0, -JELLY.height - 8 - wobble, half - 18, -JELLY.height - 4 + wobble)
    ctx.quadraticCurveTo(half + 2, -JELLY.height - 4 + wobble, half, 2)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgb(255 255 255 / 0.6)'
    for (let x = -half + 24; x < half - 10; x += 34) dot(ctx, x, -JELLY.height + 3 + wobble, 3)
  },
  cannon(ctx, g) {
    ctx.save()
    ctx.translate(0, -24)
    ctx.rotate(g.dir * 0.15)
    ctx.fillStyle = '#3b4668'
    ctx.strokeStyle = '#151b30'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(-30, -44, 60, 68, 16)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ffd166'
    ctx.beginPath()
    ctx.roundRect(-35, -52, 70, 13, 5)
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    ctx.fillStyle = '#c0573f'
    ctx.strokeStyle = '#4c1a12'
    for (const x of [-26, 26]) {
      dot(ctx, x, -11, 12)
      ctx.stroke()
    }
  },
  portal(ctx, g, time) {
    const ring = (x, y) => {
      ctx.save()
      ctx.translate(x, y - 34)
      const glow = ctx.createRadialGradient(0, 0, 4, 0, 0, 40)
      glow.addColorStop(0, '#ffffff')
      glow.addColorStop(0.5, '#c77dff')
      glow.addColorStop(1, '#5a189a')
      ctx.fillStyle = glow
      ctx.strokeStyle = '#ffd6ff'
      ctx.lineWidth = 4
      ctx.beginPath()
      ctx.ellipse(0, 0, 24, 36, 0, 0, 7)
      ctx.fill()
      ctx.stroke()
      ctx.lineWidth = 2
      for (let i = 0; i < 3; i++) {
        ctx.beginPath()
        ctx.ellipse(0, 0, 7 + i * 5, 12 + i * 7, 0, time * 3 + i * 2, time * 3 + i * 2 + 2)
        ctx.stroke()
      }
      ctx.restore()
    }
    ring(0, 0)
    ring(g.dir * (g.width / 2 + 50), -g.wall)
  },
  snowballs(ctx, g, time) {
    const ball = snowballAt(g, time)
    if (!ball) return
    ctx.translate(ball.x - g.x, g.y - ball.y)
    ctx.rotate(-g.dir * time * 7)
    ctx.fillStyle = '#ffffff'
    ctx.strokeStyle = '#7fa6c4'
    dot(ctx, 0, 0, SNOWBALL.radius)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(2, 2, SNOWBALL.radius * 0.55, 0.4, 2.6)
    ctx.stroke()
  },
  mushroom(ctx, g) {
    if (g.exit) ctx.scale(1.25, 1.25)
    ctx.fillStyle = '#f6e3c5'
    ctx.strokeStyle = '#8c5a3c'
    ctx.beginPath()
    ctx.roundRect(-9, -15, 18, 16, 4)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#ff5a6e'
    ctx.strokeStyle = '#8e2436'
    ctx.beginPath()
    ctx.moveTo(-MUSHROOM.reach - 6, -10)
    ctx.bezierCurveTo(-MUSHROOM.reach, -36, MUSHROOM.reach, -36, MUSHROOM.reach + 6, -10)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#fff'
    for (const [x, y, r] of [[-17, -18, 4], [1, -23, 5], [19, -17, 3.5]]) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, 7)
      ctx.fill()
    }
  },
  geyser(ctx, g, time) {
    const height = g.wall + GEYSER.above + 30
    const glow = ctx.createLinearGradient(0, -height, 0, 0)
    glow.addColorStop(0, 'rgb(255 255 255 / 0)')
    glow.addColorStop(1, 'rgb(255 255 255 / 0.3)')
    ctx.fillStyle = glow
    ctx.fillRect(-g.width / 2, -height, g.width, height)
    ctx.strokeStyle = '#fff'
    for (let i = 0; i < 12; i++) {
      const up = (noise(i + 3) * height + time * (190 + noise(i) * 120)) % height
      const x = (noise(i + 40) - 0.5) * (g.width - 24)
      ctx.globalAlpha = 0.65 * Math.sin((up / height) * Math.PI)
      ctx.beginPath()
      ctx.moveTo(x, -up)
      ctx.quadraticCurveTo(x + 7, -up - 14, x, -up - 28)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = '#3a4152'
    ctx.beginPath()
    ctx.roundRect(-g.width / 2 + 12, -4, g.width - 24, 7, 3)
    ctx.fill()
  },
  net(ctx, g, time) {
    ctx.translate(0, NET.depth)
    ctx.fillStyle = 'rgb(255 255 255 / 0.85)'
    const count = Math.ceil(g.width / 34)
    ctx.beginPath()
    for (let i = 0; i <= count; i++) {
      const x = -g.width / 2 + (i * g.width) / count
      const y = 14 + Math.sin(time * 1.6 + i) * 3
      ctx.moveTo(x, y)
      ctx.arc(x, y, 18 + noise(i) * 7, 0, 7)
    }
    ctx.fill()
  },
  knobs(ctx, g) {
    ctx.fillStyle = '#f2b84b'
    ctx.strokeStyle = '#7d4f12'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.arc(0, 0, g.radius, 0, 7)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = 'rgb(255 255 255 / 0.55)'
    ctx.beginPath()
    ctx.ellipse(-6, -7, 5, 3, -0.6, 0, 7)
    ctx.fill()
  },
  orbit(ctx, g, time, platforms) {
    ctx.strokeStyle = 'rgb(255 255 255 / 0.4)'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.arc(0, 0, g.radius, 0, 7)
    for (const p of platforms) {
      if (p.type !== 'orbit') continue
      ctx.moveTo(0, 0)
      ctx.lineTo(p.x - g.x, g.y - p.y)
    }
    ctx.stroke()
    ctx.fillStyle = '#ffd84d'
    ctx.beginPath()
    ctx.arc(0, 0, 11, 0, 7)
    ctx.fill()
  },
  swing(ctx, g, time) {
    const ball = swingAt(g, time)
    const x = ball.x - g.x
    const y = g.y - ball.y
    ctx.lineWidth = 7
    ctx.strokeStyle = '#6b4a2b'
    ctx.beginPath()
    ctx.moveTo(-70, 0)
    ctx.lineTo(0, -SWING.pivot)
    ctx.lineTo(70, 0)
    ctx.stroke()
    ctx.lineWidth = 3
    ctx.strokeStyle = '#c9cfdd'
    ctx.setLineDash([7, 4])
    ctx.beginPath()
    ctx.moveTo(0, -SWING.pivot)
    ctx.lineTo(x, y)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#e4486a'
    ctx.strokeStyle = '#5e1530'
    ctx.beginPath()
    for (let i = 0; i < 20; i++) {
      const radius = i % 2 ? SWING.radius * 0.82 : SWING.radius * 1.25
      ctx.lineTo(x + Math.cos((i * Math.PI) / 10) * radius, y + Math.sin((i * Math.PI) / 10) * radius)
    }
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  },
  // 불기 전에는 흐리게, 불 때는 진하게 바람 줄기를 그린다.
  gust(ctx, g, time) {
    const power = gustAt(time)
    if (!power) return
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 3
    const speed = power < 1 ? 160 : 700
    const span = g.width + 120
    for (let i = 0; i < 11; i++) {
      const along = (noise(i + 9) * span + (time % GUST.period) * speed) % span
      const x = g.dir * (span / 2 - along)
      const y = -g.dy * (0.5 + (x * g.dir) / g.width) - 14 - noise(i + 70) * 130
      ctx.globalAlpha = 0.8 * power * Math.sin((along / span) * Math.PI)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + g.dir * 46, y - g.dy * 0.18)
      ctx.stroke()
    }
  },
}

function drawPlatform(ctx, p, time) {
  const w = p.w
  if (p.gone) return
  if (p.type === 'cloud') {
    // 맨 위와 맨 아래에서는 흐려진다.
    const k = (p.y - p.home.y) / p.rise
    ctx.globalAlpha = clamp01(Math.min(k, 1 - k) * 9)
    ctx.fillStyle = '#fff'
    for (const [x, y, r] of [[-38, 12, 14], [-15, 14, 18], [12, 14, 18], [37, 12, 14]]) dot(ctx, x, y, r)
    ctx.beginPath()
    ctx.roundRect(-w / 2, 0, w, 16, 8)
    ctx.fill()
    return
  }
  if (p.type === 'turtle') {
    const face = Math.sin((time / 9) * Math.PI * 2) >= 0 ? p.dir : -p.dir
    ctx.scale(face, 1)
    ctx.fillStyle = '#9bd770'
    ctx.strokeStyle = '#2f5d2a'
    for (const [x, y, r] of [[48, 20, 11], [-24, 34, 7], [24, 34, 7]]) {
      dot(ctx, x, y, r)
      ctx.stroke()
    }
    ctx.fillStyle = '#17301a'
    dot(ctx, 52, 17, 2)
    ctx.fillStyle = '#3f9d6b'
    ctx.beginPath()
    ctx.moveTo(-w / 2, 32)
    ctx.bezierCurveTo(-w / 2, 4, -w / 2 + 12, 0, -w / 4, 0)
    ctx.lineTo(w / 4, 0)
    ctx.bezierCurveTo(w / 2 - 12, 0, w / 2, 4, w / 2, 32)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    strokeLines(ctx, [[-14, 1, -20, 31], [14, 1, 20, 31], [-36, 15, 36, 15]])
    return
  }
  if (p.type === 'plank') {
    // 부서지기 직전에는 떨린다.
    if (p.worn) ctx.translate(Math.sin(time * 70) * 2 * (p.worn / PLANK.hold), 0)
    ctx.fillStyle = '#bfe9fb'
    ctx.strokeStyle = '#4f8fb3'
  } else {
    ctx.fillStyle = p.type === 'lift' ? '#f2b84b' : p.type === 'orbit' ? '#ff9f6b' : '#c98f55'
    ctx.strokeStyle = '#5b3a1e'
  }
  ctx.beginPath()
  ctx.roundRect(-w / 2, 0, w, PLATFORM_HEIGHT, 6)
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  if (p.type === 'plank') {
    ctx.moveTo(-w * 0.2, 1)
    ctx.lineTo(-w * 0.08, 8)
    ctx.lineTo(-w * 0.16, 15)
    ctx.moveTo(w * 0.22, 1)
    ctx.lineTo(w * 0.12, 9)
    if (p.worn) {
      ctx.moveTo(-w * 0.08, 8)
      ctx.lineTo(w * 0.12, 9)
      ctx.lineTo(w * 0.3, 14)
    }
  } else {
    for (const x of [-w / 4, w / 4]) {
      ctx.moveTo(x, 2)
      ctx.lineTo(x, PLATFORM_HEIGHT - 2)
    }
  }
  ctx.stroke()
}

function drawGadgets(ctx, view, { platforms, climber: { time } }) {
  const { scale, toX, toY } = view
  const each = (x, y, reach, draw) => {
    if (!inView(view, x - reach, x + reach) || y > view.topY + 420 || y < view.bottomY - 420) return
    ctx.save()
    ctx.translate(toX(x), toY(y))
    ctx.scale(scale, scale)
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    draw()
    ctx.restore()
  }
  for (const g of TERRAIN.gadgets) each(g.x, g.y, 240, () => GADGETS[g.type](ctx, g, time, platforms))
  for (const p of platforms) each(p.x, p.y, p.w, () => drawPlatform(ctx, p, time))
}

// 최종 단계의 별. 여기에 닿으면 끝난다.
function drawStar(ctx, view, time) {
  const { h, scale, toX, toY } = view
  const x = toX(STAR.x)
  const ground = toY(SUMMIT)
  if (ground < -40 || ground > h + 260 * scale || x < -300 || x > view.w + 300) return
  const y = ground - (STAR.y - SUMMIT + Math.sin(time * 1.8) * 6) * scale

  const beam = ctx.createLinearGradient(0, ground - 520 * scale, 0, ground)
  beam.addColorStop(0, 'rgb(255 236 160 / 0)')
  beam.addColorStop(1, 'rgb(255 236 160 / 0.32)')
  ctx.fillStyle = beam
  ctx.beginPath()
  ctx.moveTo(x - 58 * scale, ground)
  ctx.lineTo(x - 100 * scale, ground - 520 * scale)
  ctx.lineTo(x + 100 * scale, ground - 520 * scale)
  ctx.lineTo(x + 58 * scale, ground)
  ctx.fill()

  const glow = ctx.createRadialGradient(x, y, 0, x, y, 110 * scale)
  glow.addColorStop(0, 'rgb(255 240 170 / 0.75)')
  glow.addColorStop(1, 'rgb(255 240 170 / 0)')
  ctx.fillStyle = glow
  ctx.fillRect(x - 110 * scale, y - 110 * scale, 220 * scale, 220 * scale)

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.sin(time * 0.9) * 0.16)
  ctx.fillStyle = '#ffd84d'
  ctx.strokeStyle = '#fff7d6'
  ctx.lineWidth = 3 * scale
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i < 10; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 5
    const radius = (i % 2 ? 17 : 37) * scale
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius)
  }
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.restore()
}

function drawSpots(ctx, view, spots) {
  const { h, w, scale, toX, toY } = view
  ctx.font = `600 ${Math.max(10.5, 12 * scale)}px ${FONT}`
  ctx.textBaseline = 'top'
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgb(255 255 255 / 0.7)'
  for (const { ledge, count } of spots) {
    const x = toX((ledge.left + ledge.right) / 2)
    const y = toY(ledge.y) + 15 * scale
    if (y < -30 || y > h + 30 || x < -80 || x > w + 80) continue
    ctx.fillText(`여기서 ${count.toLocaleString('ko-KR')}명 추락`, x, y)
  }
}

function drawClimber(ctx, view, climber, { blink, scared, slimeContact }) {
  const { scale, toX, toY } = view
  const r = T.SLIME_RADIUS * scale
  const x = toX(climber.x)
  const y = toY(climber.y)
  const headX = toX(climber.headX)
  const headY = toY(climber.headY)
  const aimAngle = Math.atan2(headY - y, headX - x)
  const outline = '#14694a'

  // 슬라임. 바닥에서는 납작해지고 공중에서는 길어진다.
  const stretch = slimeContact ? 0.96 : 1 + Math.min(0.16, Math.abs(climber.vy) / 5000)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-climber.angle)
  ctx.translate(0, r)
  ctx.scale(1 / stretch, stretch)
  ctx.lineWidth = 1.8 * scale
  ctx.lineJoin = 'round'
  // 머리 위 새싹
  ctx.strokeStyle = '#3f8f3a'
  ctx.fillStyle = '#7ed957'
  const sway = clamp(-climber.vx / 900, -0.5, 0.5)
  ctx.save()
  ctx.translate(0, -r * 2.05)
  ctx.rotate(sway)
  ctx.beginPath()
  ctx.moveTo(0, r * 0.1)
  ctx.lineTo(0, -r * 0.32)
  ctx.stroke()
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(side * r * 0.27, -r * 0.42, r * 0.29, r * 0.15, side * -0.45, 0, 7)
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()

  const skin = ctx.createLinearGradient(0, -r * 2.1, 0, 0)
  skin.addColorStop(0, '#6ff0b8')
  skin.addColorStop(1, '#2cc583')
  ctx.fillStyle = skin
  ctx.strokeStyle = outline
  ctx.beginPath()
  ctx.moveTo(-r * 1.12, -r * 0.3)
  ctx.bezierCurveTo(-r * 1.12, -r * 1.4, -r * 0.65, -r * 2.05, 0, -r * 2.05)
  ctx.bezierCurveTo(r * 0.65, -r * 2.05, r * 1.12, -r * 1.4, r * 1.12, -r * 0.3)
  ctx.quadraticCurveTo(r * 1.12, 0, r * 0.8, 0)
  ctx.lineTo(-r * 0.8, 0)
  ctx.quadraticCurveTo(-r * 1.12, 0, -r * 1.12, -r * 0.3)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = 'rgb(255 255 255 / 0.55)'
  ctx.beginPath()
  ctx.ellipse(-r * 0.5, -r * 1.55, r * 0.24, r * 0.13, -0.6, 0, 7)
  ctx.fill()

  const lookX = Math.cos(aimAngle) * r * 0.2
  const lookY = Math.sin(aimAngle) * r * 0.14
  ctx.fillStyle = '#0d3527'
  for (const side of [-1, 1]) {
    ctx.beginPath()
    ctx.ellipse(
      side * r * 0.38 + lookX,
      -r * 1.12 + lookY,
      r * (scared ? 0.18 : 0.14),
      r * (blink ? 0.03 : scared ? 0.27 : 0.21),
      0, 0, 7,
    )
    ctx.fill()
  }
  ctx.strokeStyle = '#0d3527'
  ctx.beginPath()
  if (scared) ctx.ellipse(lookX, -r * 0.68 + lookY, r * 0.12, r * 0.16, 0, 0, 7)
  else ctx.arc(lookX, -r * 0.86 + lookY, r * 0.17, 0.3, Math.PI - 0.3)
  ctx.stroke()
  ctx.restore()

  // 뚫어뻥 자루
  const length = Math.hypot(headX - x, headY - y)
  const k = T.HEAD_RADIUS * scale
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(aimAngle)
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#5b3a1e'
  ctx.lineWidth = 7 * scale
  ctx.beginPath()
  ctx.moveTo(r * 0.8, 0)
  ctx.lineTo(Math.max(r * 0.8, length - k * 0.6), 0)
  ctx.stroke()
  ctx.strokeStyle = '#e8c48e'
  ctx.lineWidth = 4 * scale
  ctx.stroke()
  ctx.fillStyle = '#3ddc97'
  ctx.strokeStyle = outline
  ctx.lineWidth = 1.6 * scale
  for (const at of [r * 0.95, r * 1.42]) {
    ctx.beginPath()
    ctx.arc(at, 0, r * 0.24, 0, 7)
    ctx.fill()
    ctx.stroke()
  }
  ctx.restore()

  // 고무. 붙으면 바위 면을 따라 납작하게 눌린다.
  const { grip } = climber
  ctx.save()
  ctx.translate(headX, headY)
  ctx.rotate(grip ? Math.atan2(grip.y, -grip.x) : aimAngle)
  const wide = grip ? 1.75 : 1.45
  const front = k * (grip ? 0.95 : 1.05)
  ctx.fillStyle = '#e4572e'
  ctx.strokeStyle = '#7a2412'
  ctx.lineWidth = 1.8 * scale
  ctx.beginPath()
  ctx.moveTo(-k * 0.95, -k * 0.45)
  ctx.bezierCurveTo(-k * 0.4, -k * 0.6, -k * 0.5, -k * wide, front, -k * wide)
  ctx.lineTo(front, k * wide)
  ctx.bezierCurveTo(-k * 0.5, k * wide, -k * 0.4, k * 0.6, -k * 0.95, k * 0.45)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  ctx.strokeStyle = 'rgb(255 255 255 / 0.4)'
  ctx.beginPath()
  ctx.moveTo(-k * 0.1, -k * 0.75)
  ctx.quadraticCurveTo(k * 0.1, -k * 1.15, k * 0.55, -k * 1.2)
  ctx.stroke()
  ctx.restore()
}

// 다음 디딜 곳이 보이도록 휴대폰에서도 가로 540은 담는다.
export const viewScale = ({ w, h }) => Math.min(w / 540, h / 640)

export function cameraFor(size, camera) {
  const { w, h } = size
  const scale = viewScale(size)
  const anchor = h * 0.58
  const half = w / 2 / scale
  // 화면이 맵보다 넓으면 가운데에 둔다.
  const edge = Math.min(half - 90, WORLD_WIDTH / 2)
  const cx = clamp(camera.x, edge, WORLD_WIDTH - edge)
  const cy = Math.max(camera.y, (h * camera.ground) / scale)
  return {
    w,
    h,
    scale,
    x: cx,
    meters: toMeters(clamp(camera.y, 0, SUMMIT)),
    toX: (x) => w / 2 + (x - cx) * scale,
    toY: (y, depth = 1) => anchor - (y - cy) * scale * depth,
    fromX: (x) => cx + (x - w / 2) / scale,
    fromY: (y) => cy - (y - anchor) / scale,
    leftX: cx - half,
    rightX: cx + half,
    topY: cy + anchor / scale,
    bottomY: cy - (h - anchor) / scale,
  }
}

export function render(ctx, size, scene) {
  const view = cameraFor(size, scene.camera)
  drawSky(ctx, view, scene.time)

  ctx.save()
  ctx.translate(scene.shakeX, scene.shakeY)
  drawRock(ctx, view)
  drawPlants(ctx, view)
  drawSigns(ctx, view)
  drawGadgets(ctx, view, scene)
  drawStar(ctx, view, scene.time)
  drawSpots(ctx, view, scene.spots)
  drawClimber(ctx, view, scene.climber, scene)
  for (const p of scene.particles) {
    ctx.globalAlpha = clamp01(p.life / 0.3)
    ctx.fillStyle = p.color
    ctx.beginPath()
    ctx.arc(view.toX(p.x), view.toY(p.y), p.size * view.scale, 0, 7)
    ctx.fill()
  }
  ctx.restore()
  ctx.globalAlpha = 1
}
