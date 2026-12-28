// 단계마다 다르게 나오는 장치의 크기와 움직임. 위치는 모두 시간만으로 정해져 물리와 그림이 같은 값을 쓴다.
// dir은 길이 나아가는 방향(1 오른쪽, -1 왼쪽)이다.

export const PLATFORM_HEIGHT = 16
export const MUSHROOM = { reach: 30, height: 22, speed: 680, push: 90 }
export const GEYSER = { rise: 330, push: 260, above: 40 }
export const SWING = { pivot: 232, length: 186, radius: 21, angle: 0.85, period: 3.4, knock: 430 }
export const GUST = { period: 4.6, warn: 0.7, blow: 1.5, force: 440 }
// 구멍 아래 구름. 빠지면 들어온 쪽으로 튕겨 올린다.
export const NET = { depth: 110, speed: 620, flight: 0.95 }
export const PLANK = { hold: 0.9, gone: 2.4 }
export const JELLY = { speed: 560, height: 16 }
export const SNOWBALL = { radius: 17, period: 3.6, roll: 2.5, knock: 250 }
export const CANNON = { reach: 32, hold: 0.7, speed: 850, push: 125 }
export const PORTAL = { reach: 26 }
const TURTLE_PERIOD = 9
const CLOUD_SPEED = 75
const LIFT = { speed: 120, wait: 1.3 }
const FERRY_PERIOD = 5.4
const ORBIT_SPEED = 0.72

// 발판 윗면의 가운데 위치
export function platformAt(p, time) {
  if (p.type === 'ferry') {
    const k = (1 - Math.cos((time / FERRY_PERIOD) * Math.PI * 2)) / 2
    return { x: p.x + p.dir * p.travel * (k - 0.5), y: p.y + p.rise * k }
  }
  if (p.type === 'lift') {
    const ride = p.rise / LIFT.speed
    const t = time % (2 * (ride + LIFT.wait))
    if (t < LIFT.wait) return { x: p.x, y: p.y }
    if (t < LIFT.wait + ride) return { x: p.x, y: p.y + (t - LIFT.wait) * LIFT.speed }
    if (t < 2 * LIFT.wait + ride) return { x: p.x, y: p.y + p.rise }
    return { x: p.x, y: p.y + p.rise - (t - 2 * LIFT.wait - ride) * LIFT.speed }
  }
  if (p.type === 'orbit') {
    const angle = time * ORBIT_SPEED + p.phase
    return { x: p.x - p.dir * Math.cos(angle) * p.radius, y: p.y + Math.sin(angle) * p.radius }
  }
  if (p.type === 'turtle') {
    return { x: p.x - p.dir * p.travel * 0.5 * Math.cos((time / TURTLE_PERIOD) * Math.PI * 2), y: p.y }
  }
  // 끝까지 오르면 맨 아래에서 다시 나온다.
  if (p.type === 'cloud') return { x: p.x, y: p.y + ((time * CLOUD_SPEED + p.phase * p.rise) % p.rise) }
  return { x: p.x, y: p.y }
}

// 비탈 위에서 굴러 내려오는 눈덩이. 없을 때는 null
export function snowballAt(slope, time) {
  const k = (time % SNOWBALL.period) / SNOWBALL.roll
  if (k > 1) return null
  return {
    x: slope.x + slope.dir * slope.width * (0.5 - k),
    y: slope.y + slope.dy * (1 - k) + SNOWBALL.radius * 1.3,
  }
}

export function swingAt(swing, time) {
  const angle = SWING.angle * Math.sin((time / SWING.period) * Math.PI * 2)
  return { x: swing.x + Math.sin(angle) * SWING.length, y: swing.y + SWING.pivot - Math.cos(angle) * SWING.length }
}

// 0 잠잠함, 0~1 불기 직전, 1 부는 중
export function gustAt(time) {
  const t = time % GUST.period
  const start = GUST.period - GUST.blow
  if (t >= start) return 1
  return Math.max(0, (t - start + GUST.warn) / GUST.warn) * 0.5
}
