import Matter from 'matter-js'
import { START_X, TUNING as T } from './config'
import {
  CANNON, GEYSER, GUST, JELLY, MUSHROOM, NET, PLANK, PLATFORM_HEIGHT, PORTAL, SNOWBALL, SWING,
  gustAt, platformAt, snowballAt, swingAt,
} from './gadgets'
import { TERRAIN } from './terrain'

const { Bodies, Body, Composite, Engine, Events, Vertices } = Matter

const STEP_MS = T.SUBSTEP * 1000
// matter의 속도 단위는 16.67ms 동안 움직인 거리다.
const PER_SECOND = 60
const ACTIVE_RANGE = 520
const ROCK_GROUP = 1
const SLIME_GROUP = 2
const HEAD_GROUP = 4

export const clamp = (n, low, high) => Math.min(high, Math.max(low, n))
const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle))

function createBlock(block) {
  // matter는 y가 아래쪽이 양수다.
  const vertices = Vertices.clockwiseSort(block.points.map(({ x, y }) => ({ x, y: -y })))
  const friction = block.kind === 'ice' ? T.ICE_FRICTION : T.ROCK_FRICTION
  const body = Body.create({
    position: Vertices.centre(vertices),
    vertices,
    isStatic: true,
    friction,
    frictionStatic: block.kind === 'ice' ? 0 : 0.5,
    label: block.kind,
  })
  return body
}

/**
 * 슬라임(slime)과 뚫어뻥 고무(head) 두 강체를 힘으로만 잇는다. 자루는 부딪히지 않는다.
 * 고무를 바위 쪽으로 누르면 그 자리에 달라붙고, 같은 힘이 반대로 몸에 실려 끌려 올라가거나 밀려난다.
 */
export function createClimber({ x = START_X, y = T.SLIME_RADIUS, terrain = TERRAIN } = {}) {
  const engine = Engine.create({ positionIterations: 8, velocityIterations: 6 })
  engine.gravity.scale = 0
  const blocks = terrain.blocks.map(createBlock)
  let active = new Set()
  let stuckTime = 0
  let grip = null // 고무가 붙은 자리 { x, y, normal }
  let gripRest = 0
  let time = 0
  let bounceRest = 0
  let loaded = null // 들어간 대포 { gadget, left }
  let center = { x: Infinity, y: Infinity }

  const slime = Bodies.polygon(x, -y, 10, T.SLIME_RADIUS, {
    friction: T.SLIME_FRICTION,
    frictionStatic: 0.5,
    frictionAir: 0,
    restitution: T.SLIME_BOUNCE,
    slop: 0.02,
    label: 'slime',
  })
  Body.setMass(slime, T.SLIME_MASS)
  const head = Bodies.circle(x + T.REACH_MIN, -y - T.REACH_MIN, T.HEAD_RADIUS, {
    friction: T.HEAD_FRICTION,
    frictionStatic: T.HEAD_GRIP,
    frictionAir: 0,
    restitution: 0,
    slop: 0.02,
    label: 'head',
  })
  Body.setMass(head, T.HEAD_MASS)
  Body.setInertia(head, Infinity)
  // 도구는 자기 몸통과 부딪히지 않는다.
  slime.collisionFilter.group = -1
  head.collisionFilter.group = -1
  slime.collisionFilter.category = SLIME_GROUP
  head.collisionFilter.category = HEAD_GROUP
  const platforms = terrain.platforms.map((spec) => {
    const at = platformAt(spec, 0)
    const body = Bodies.rectangle(at.x, -at.y + PLATFORM_HEIGHT / 2, spec.w, PLATFORM_HEIGHT, {
      isStatic: true,
      friction: T.ROCK_FRICTION,
      label: 'platform',
    })
    body.collisionFilter.category = ROCK_GROUP
    return { ...spec, ...at, body, home: spec, worn: 0, gone: 0 }
  })
  Composite.add(engine.world, [slime, head, ...platforms.map(({ body }) => body)])

  // 따라갈 목표를 극좌표로 두어야 도구가 몸통을 뚫지 않고 돌아서 움직인다.
  const arm = { angle: Math.PI / 4, length: T.REACH_MIN * 1.4 }
  const safeSlime = { ...slime.position }
  const safeHead = { ...head.position }
  const climber = {
    slime, head, arm, engine, safeSlime, safeHead,
    slimeContact: false,
    headContact: false,
    headOnIce: false,
    platforms,
    impacts: [],
    events: [],
  }

  Events.on(engine, 'collisionStart', ({ pairs }) => {
    for (const { bodyA, bodyB, collision } of pairs) {
      const mover = bodyA.isStatic ? bodyB : bodyA
      const normal = collision.normal
      const speed = Math.abs(mover.velocity.x * normal.x + mover.velocity.y * normal.y)
      const point = collision.supports[0] ?? mover.position
      climber.impacts.push({
        part: mover.label,
        speed: speed * PER_SECOND,
        x: point.x,
        y: -point.y,
      })
    }
  })

  function activateNear() {
    const { x: px, y: py } = slime.position
    if (Math.abs(px - center.x) < 120 && Math.abs(py - center.y) < 120) return
    center = { x: px, y: py }
    const next = new Set(
      blocks.filter(
        ({ bounds }) =>
          bounds.min.y < py + ACTIVE_RANGE &&
          bounds.max.y > py - ACTIVE_RANGE &&
          bounds.min.x < px + ACTIVE_RANGE &&
          bounds.max.x > px - ACTIVE_RANGE,
      ),
    )
    for (const block of active) if (!next.has(block)) Composite.remove(engine.world, block)
    for (const block of next) if (!active.has(block)) Composite.add(engine.world, block)
    active = next
  }

  // 발판은 위에서만 닿는다. 아래에 있을 때는 지나가므로 발판에 끼이거나 눌리지 않는다.
  function movePlatforms() {
    for (const p of platforms) {
      const before = p.y
      Object.assign(p, platformAt(p.home, time))
      const jumped = Math.abs(p.y - before) > 20
      if (jumped && grip?.ground === p.body) releaseGrip()
      Body.setPosition(p.body, { x: p.x, y: -p.y + PLATFORM_HEIGHT / 2 }, !jumped)
      if (p.type === 'plank') wearPlank(p)
      const above = (body, margin) => -body.position.y - p.y > margin
      p.body.collisionFilter.mask = p.gone
        ? 0
        : (above(slime, T.SLIME_RADIUS * 0.4) ? SLIME_GROUP : 0) | (above(head, 2) ? HEAD_GROUP : 0)
    }
  }

  // 얼음판은 닿은 뒤 잠시 버티다 부서지고, 조금 뒤 다시 생긴다.
  function wearPlank(p) {
    if (p.gone) {
      p.gone = Math.max(0, p.gone - T.SUBSTEP)
      return
    }
    const touched = climber.standing === p.body || grip?.ground === p.body
    if (touched && !p.worn) climber.events.push('crack')
    if (touched || p.worn) p.worn += T.SUBSTEP
    if (p.worn < PLANK.hold) return
    p.worn = 0
    p.gone = PLANK.gone
    climber.events.push('shatter')
    if (grip?.ground === p.body) releaseGrip()
  }

  function launch(vx, vy, event) {
    if (grip) releaseGrip()
    bounceRest = 0.3
    const velocity = { x: vx / PER_SECOND, y: -vy / PER_SECOND }
    Body.setVelocity(slime, velocity)
    Body.setVelocity(head, velocity)
    climber.events.push(event)
  }

  function moveTo(x, y) {
    if (grip) releaseGrip()
    const dx = x - slime.position.x
    const dy = -y - slime.position.y
    Body.setPosition(slime, { x, y: -y })
    Body.setPosition(head, { x: head.position.x + dx, y: head.position.y + dy })
    Object.assign(safeSlime, slime.position)
    Object.assign(safeHead, slime.position)
    center = { x: Infinity, y: Infinity }
  }

  // 대포에 들어가면 잠시 뒤 정해진 길로 쏘아 올린다.
  function holdInCannon() {
    if (!loaded) return
    const { gadget } = loaded
    loaded.left -= T.SUBSTEP
    Body.setPosition(slime, { x: gadget.x, y: -(gadget.y + T.SLIME_RADIUS + 4) })
    Body.setVelocity(slime, { x: 0, y: 0 })
    if (loaded.left > 0) return
    loaded = null
    launch(gadget.dir * CANNON.push, CANNON.speed, 'boom')
  }

  // 버섯, 바람, 철퇴는 몸이 닿았는지만 보고 속도를 바꾼다.
  function applyGadgets() {
    bounceRest = Math.max(0, bounceRest - T.SUBSTEP)
    const px = slime.position.x
    const foot = -slime.position.y - T.SLIME_RADIUS
    const v = Body.getVelocity(slime)
    const vx = v.x * PER_SECOND
    const vy = -v.y * PER_SECOND
    for (const g of terrain.gadgets) {
      if (Math.abs(px - g.x) > 400) continue
      const inside = Math.abs(px - g.x) < g.width / 2
      if (g.type === 'mushroom') {
        const near = Math.abs(px - g.x) < MUSHROOM.reach && foot > g.y - 6 && foot < g.y + MUSHROOM.height
        // 위층으로 보내는 버섯은 더 세다.
        if (near && vy < 60 && !bounceRest) {
          if (g.exit) launch((g.x + g.dir * 135 - px) / 1.3, CANNON.speed, 'bounce')
          else launch(vx * 0.4 + g.dir * MUSHROOM.push, MUSHROOM.speed, 'bounce')
        }
      } else if (g.type === 'jelly') {
        if (inside && foot > g.y - 6 && foot < g.y + JELLY.height && vy < 60 && !bounceRest) {
          launch(vx * 0.5 + g.dir * 80, JELLY.speed, 'bounce')
        }
      } else if (g.type === 'cannon') {
        const near = Math.abs(px - g.x) < CANNON.reach && foot > g.y - 6 && foot < g.y + 50
        if (!near || loaded || bounceRest) continue
        if (grip) releaseGrip()
        loaded = { gadget: g, left: CANNON.hold }
        climber.events.push('load')
      } else if (g.type === 'portal') {
        if (Math.abs(px - g.x) > PORTAL.reach || foot < g.y - 6 || foot > g.y + 60) continue
        moveTo(g.x + g.dir * (g.width / 2 + 50), g.y + g.wall + T.SLIME_RADIUS + 14)
        launch(g.dir * 60, 160, 'warp')
        return
      } else if (g.type === 'snowballs') {
        const ball = snowballAt(g, time)
        // 고무를 붙이고 있으면 눈덩이가 와도 버틴다.
        if (!ball || grip || bounceRest) continue
        if (Math.hypot(px - ball.x, -slime.position.y - ball.y) > SNOWBALL.radius + T.SLIME_RADIUS) continue
        launch(-g.dir * SNOWBALL.knock, 230, 'knock')
      } else if (g.type === 'net') {
        if (Math.abs(px - g.x) > g.width / 2 + 10 || foot > g.y - NET.depth || foot < g.y - NET.depth - 40 || vy > 0) continue
        const back = g.x - g.dir * (g.width / 2 + 45)
        launch((back - px) / NET.flight, NET.speed, 'bounce')
      } else if (g.type === 'geyser') {
        if (!inside || foot < g.y - 10 || foot > g.y + g.wall + GEYSER.above) continue
        const lift = clamp((GEYSER.rise - vy) * 7, 0, 2300) * T.SUBSTEP
        // 벽에 문질러 멈추지 않도록 턱을 넘을 때까지는 기둥 가운데로 모은다.
        const over = foot > g.y + g.wall + 4
        const drift = over ? GEYSER.push * g.dir : (g.x - px) * 3
        const push = clamp((drift - vx) * 4, -700, 700) * T.SUBSTEP
        Body.setVelocity(slime, { x: v.x + push / PER_SECOND, y: v.y - lift / PER_SECOND })
      } else if (g.type === 'gust') {
        if (!inside || gustAt(time) < 1 || foot > g.y + g.dy + 160) continue
        Body.setVelocity(slime, { x: v.x - (g.dir * GUST.force * T.SUBSTEP) / PER_SECOND, y: v.y })
      } else if (g.type === 'swing') {
        const ball = swingAt(g, time)
        const dx = px - ball.x
        const dy = -slime.position.y - ball.y
        if (bounceRest || Math.hypot(dx, dy) > SWING.radius + T.SLIME_RADIUS) continue
        launch((Math.sign(dx) || -g.dir) * SWING.knock, 260, 'knock')
      }
    }
  }

  function moveArm(aim) {
    const dt = T.SUBSTEP
    const distance = Math.hypot(aim.x, aim.y)
    if (distance > 1) {
      const turn = wrapAngle(Math.atan2(aim.y, aim.x) - arm.angle)
      const maxTurn = T.MAX_ANGULAR_SPEED * dt
      arm.angle = wrapAngle(arm.angle + clamp(turn, -maxTurn, maxTurn))
    }
    const length = clamp(distance, T.REACH_MIN, T.REACH_MAX)
    const maxExtend = T.MAX_EXTEND_SPEED * dt
    arm.length += clamp(length - arm.length, -maxExtend, maxExtend)
  }

  // 스프링-댐퍼: 도구 끝이 목표에 가까울수록 느려지는 상대 속도를 힘의 한도 안에서 맞춘다.
  function applyForces() {
    const dt = T.SUBSTEP
    const pv = Body.getVelocity(slime)
    const hv = Body.getVelocity(head)
    const p = { x: pv.x * PER_SECOND, y: pv.y * PER_SECOND }
    const h = { x: hv.x * PER_SECOND, y: hv.y * PER_SECOND }

    const errorX = slime.position.x + Math.cos(arm.angle) * arm.length - head.position.x
    const errorY = slime.position.y - Math.sin(arm.angle) * arm.length - head.position.y
    const reduced = (slime.mass * head.mass) / (slime.mass + head.mass)
    let jx = reduced * (errorX * T.STIFFNESS - (h.x - p.x))
    let jy = reduced * (errorY * T.STIFFNESS - (h.y - p.y))
    const limit = T.MAX_FORCE * slime.mass * T.GRAVITY * dt
    const size = Math.hypot(jx, jy)
    if (size > limit) {
      jx *= limit / size
      jy *= limit / size
    }

    const cap = (vx, vy, max) => {
      const speed = Math.hypot(vx, vy)
      const k = speed > max ? max / speed / PER_SECOND : 1 / PER_SECOND
      return { x: vx * k, y: vy * k }
    }
    const fall = T.GRAVITY * dt
    Body.setVelocity(slime, cap(p.x - jx / slime.mass, p.y - jy / slime.mass + fall, T.MAX_FALL_SPEED))
    Body.setVelocity(head, cap(h.x + jx / head.mass, h.y + jy / head.mass + fall, T.MAX_HEAD_SPEED))

    const spin = Body.getAngularVelocity(slime)
    const upright = -wrapAngle(slime.angle) * T.UPRIGHT * T.UPRIGHT * dt
    Body.setAngularVelocity(slime, (spin * PER_SECOND * (1 - 2 * T.UPRIGHT * dt) + upright) / PER_SECOND)
  }

  // 세게 눌리면 충돌 계산만으로는 바위 속에 박힐 수 있다.
  // 중심이 바위 안으로 들어가면 직전의 바깥 자리로 되돌린다.
  function keepOutside(body, safe) {
    const { x, y } = body.position
    for (const { bounds, vertices } of active) {
      if (x < bounds.min.x || x > bounds.max.x || y < bounds.min.y || y > bounds.max.y) continue
      if (!Vertices.contains(vertices, body.position)) continue
      Body.setPosition(body, safe)
      Body.setVelocity(body, { x: 0, y: 0 })
      return
    }
    safe.x = x
    safe.y = y
  }

  const inRock = (point) => {
    for (const { bounds, vertices } of active) {
      if (
        point.x > bounds.min.x && point.x < bounds.max.x &&
        point.y > bounds.min.y && point.y < bounds.max.y &&
        Vertices.contains(vertices, point)
      ) return true
    }
    return false
  }

  const targetOffset = () => ({
    x: slime.position.x + Math.cos(arm.angle) * arm.length - head.position.x,
    y: slime.position.y - Math.sin(arm.angle) * arm.length - head.position.y,
  })

  // 바위 쪽으로 누르면 붙고, 바깥쪽으로 충분히 당기면 떨어진다.
  function updateGrip() {
    gripRest = Math.max(0, gripRest - T.SUBSTEP)
    const target = targetOffset()
    if (grip) {
      const pull = target.x * grip.normal.x + target.y * grip.normal.y
      const reach = Math.hypot(head.position.x - slime.position.x, head.position.y - slime.position.y)
      if (pull > T.STICK_RELEASE || reach > T.REACH_MAX * 1.35) releaseGrip()
      return
    }
    if (gripRest > 0) return
    for (const { isActive, bodyA, bodyB, collision } of engine.pairs.list) {
      if (!isActive || (bodyA !== head && bodyB !== head)) continue
      const ground = bodyA === head ? bodyB : bodyA
      if (ground.label === 'ice') continue
      let { x, y } = collision.normal
      const point = collision.supports[0] ?? ground.position
      if ((head.position.x - point.x) * x + (head.position.y - point.y) * y < 0) {
        x = -x
        y = -y
      }
      if (target.x * x + target.y * y > -T.STICK_PRESS) continue
      grip = {
        ground,
        x: head.position.x - ground.position.x,
        y: head.position.y - ground.position.y,
        normal: { x, y },
      }
      climber.events.push('stick')
      return
    }
  }

  function releaseGrip() {
    grip = null
    gripRest = T.STICK_REST
    climber.events.push('pop')
  }

  function holdGrip() {
    if (!grip) return
    // 움직이는 발판에 붙으면 함께 움직인다.
    const { ground } = grip
    Body.setPosition(head, { x: ground.position.x + grip.x, y: ground.position.y + grip.y })
    Body.setVelocity(head, { x: 0, y: 0 })
  }

  // 자루는 바위를 통과하므로 도구 끝이 벽이나 바닥 건너편에 끼일 수 있다.
  // 바위에 가로막힌 채 한동안 커서를 따라가지 못하면 몸통으로 거둬들인다.
  function freeStuckHead() {
    const from = slime.position
    const to = head.position
    const lag = Math.hypot(
      from.x + Math.cos(arm.angle) * arm.length - to.x,
      from.y - Math.sin(arm.angle) * arm.length - to.y,
    )
    // 턱에 걸 때는 모서리만 살짝 지난다. 자루가 절반쯤 묻혔을 때만 끼인 것으로 본다.
    const buried =
      lag > T.STUCK_DISTANCE &&
      [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9].filter((t) =>
        inRock({ x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }),
      ).length >= 4
    stuckTime = buried ? stuckTime + T.SUBSTEP : Math.max(0, stuckTime - T.SUBSTEP * 0.3)
    if (stuckTime < T.STUCK_SECONDS) return
    stuckTime = 0
    grip = null
    Body.setPosition(head, from)
    Body.setVelocity(head, Body.getVelocity(slime))
    safeHead.x = from.x
    safeHead.y = from.y
  }

  function readContacts() {
    climber.slimeContact = false
    climber.headContact = false
    climber.headOnIce = false
    climber.standing = null
    for (const { isActive, bodyA, bodyB } of engine.pairs.list) {
      if (!isActive) continue
      const mover = bodyA.isStatic ? bodyB : bodyA
      const ground = bodyA.isStatic ? bodyA : bodyB
      if (mover === slime) {
        climber.slimeContact = true
        if (ground.label === 'platform') climber.standing = ground
      }
      if (mover === head) {
        climber.headContact = true
        if (ground.label === 'ice') climber.headOnIce = true
      }
    }
  }

  // aim: 몸통 중심에서 본 목표 위치(y는 위쪽이 양수)
  climber.step = (aim) => {
    activateNear()
    moveArm(aim)
    time += T.SUBSTEP
    movePlatforms()
    applyForces()
    applyGadgets()
    holdInCannon()
    Engine.update(engine, STEP_MS)
    keepOutside(slime, safeSlime)
    holdGrip()
    keepOutside(head, safeHead)
    updateGrip()
    freeStuckHead()
    readContacts()
  }
  climber.read = () => {
    const v = Body.getVelocity(slime)
    const hv = Body.getVelocity(head)
    return {
      time,
      x: slime.position.x,
      y: -slime.position.y,
      vx: v.x * PER_SECOND,
      vy: -v.y * PER_SECOND,
      angle: -slime.angle,
      headX: head.position.x,
      headY: -head.position.y,
      headVx: hv.x * PER_SECOND,
      headVy: -hv.y * PER_SECOND,
      // 고무가 붙은 면의 바깥 방향
      grip: grip && { x: grip.normal.x, y: -grip.normal.y },
    }
  }
  climber.place = (px, py) => {
    grip = null
    loaded = null
    Body.setPosition(slime, { x: px, y: -py })
    Body.setVelocity(slime, { x: 0, y: 0 })
    Body.setPosition(head, { x: px + arm.length * Math.cos(arm.angle), y: -py - arm.length * Math.sin(arm.angle) })
    Body.setVelocity(head, { x: 0, y: 0 })
    Object.assign(safeSlime, slime.position)
    Object.assign(safeHead, head.position)
    center = { x: Infinity, y: Infinity }
  }
  return climber
}
