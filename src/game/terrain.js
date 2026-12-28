import { UNITS_PER_METER, WORLD_WIDTH } from './config'

// 산길을 단계마다 "앞으로 가는 순서"대로 적는다. 단계가 바뀔 때마다 방향이 반대가 된다.
// 지형 (길이, 높이차): flat 평지 / slope 비탈 / ice 얼음 비탈 / up 절벽(높이만)
// 모양 (길이, 높이): hill 언덕 / waves 물결 / dip 골짜기 / crags 뾰족바위. 끝나면 원래 높이로 돌아온다.
// 조형물 (길이): log 통나무 / stump 그루터기 / column 쓰러진 기둥 / snowman 눈사람 / gem 수정
// 땅 위의 장치 (길이): 뒤에 오는 up을 오르게 돕거나 앞을 막는다.
//   mushroom 버섯 / jelly 젤리 / geyser 바람기둥 / lift 엘리베이터 / portal 마법 문 / turtle 거북이 / swing 철퇴
// 비탈 위의 장치 (길이, 높이차): gust 돌풍 / snowballs 눈덩이
// 구멍 위의 장치 (구멍 너비, 높이차):
//   ferry 오가는 발판 / knobs 매달리는 돌 / planks 부서지는 얼음판 / orbit 관람차
// rise는 단계 전체에서 오르는 높이(m)이고, 비탈과 절벽의 높이는 여기에 맞게 비율로 조정된다.
// exit는 단계 끝에서 위층으로 올려 주는 장치다. 단계마다 다르게 둔다.
const STAGES = [
  {
    name: '새벽 산책길',
    tip: '버섯을 밟으면 통통 튀어 올라요',
    rise: 11,
    exit: 'mushroom',
    moves: [
      ['flat', 400], ['hill', 260, 50], ['flat', 150], ['slope', 320, 80], ['flat', 130], ['log', 110],
      ['flat', 130], ['mushroom', 110], ['up', 100], ['flat', 160], ['waves', 360, 26], ['flat', 140],
      ['stump', 110], ['flat', 120], ['slope', 300, 90], ['flat', 150], ['mushroom', 110], ['up', 110],
      ['flat', 180],
    ],
  },
  {
    name: '햇살 언덕',
    tip: '바람기둥에 들어가면 둥실 떠올라요',
    rise: 15,
    exit: 'geyser',
    moves: [
      ['flat', 190], ['slope', 260, 150], ['flat', 130], ['geyser', 130], ['up', 190], ['flat', 170],
      ['dip', 260, 60], ['flat', 130], ['jelly', 200], ['up', 120], ['flat', 150], ['turtle', 300],
      ['flat', 120], ['crags', 260, 44], ['flat', 130], ['slope', 260, 150], ['flat', 120],
    ],
  },
  {
    name: '노을 고개',
    tip: '발판을 타고, 동그란 돌에 매달려 건너요',
    rise: 19,
    exit: 'lift',
    nets: true, // 구멍 아래에 구름을 깔아 떨어지지 않게 한다
    moves: [
      ['flat', 180], ['slope', 250, 190], ['flat', 130], ['ferry', 270, 0], ['flat', 150], ['column', 150],
      ['flat', 120], ['slope', 230, 180], ['flat', 130], ['knobs', 130, 0], ['flat', 140], ['geyser', 130],
      ['up', 230], ['flat', 140], ['crags', 240, 52], ['flat', 120], ['slope', 240, 200], ['flat', 130],
    ],
  },
  {
    name: '달빛 빙판',
    tip: '눈덩이가 오면 바닥에 붙어서 버텨요',
    rise: 22,
    exit: 'cannon',
    nets: true,
    moves: [
      ['flat', 170], ['ice', 110, 26], ['flat', 130], ['snowballs', 300, 200], ['flat', 140],
      ['planks', 260, 0], ['flat', 140], ['lift', 130], ['up', 330], ['flat', 140], ['snowman', 110],
      ['flat', 120], ['slope', 230, 190], ['flat', 120], ['planks', 250, 30], ['flat', 140],
      ['slope', 230, 170], ['flat', 120],
    ],
  },
  {
    name: '별똥별 절벽',
    tip: '돌풍이 불면 바닥에 붙고, 마법 문으로 들어가요',
    rise: 25,
    exit: 'cloud',
    moves: [
      ['flat', 170], ['swing', 330], ['flat', 100], ['slope', 230, 200], ['flat', 130], ['orbit', 300, 60],
      ['flat', 150], ['geyser', 130], ['up', 340], ['flat', 140], ['gust', 230, 200], ['flat', 120],
      ['gem', 110], ['flat', 120], ['knobs', 140, 0], ['flat', 130], ['portal', 120], ['up', 380],
      ['flat', 160],
    ],
  },
  // 최종 단계. 별에 닿으면 끝난다.
  {
    name: '별의 제단',
    tip: '저 끝의 별에 닿으면 끝나요',
    rise: 8,
    length: 1500,
    moves: [
      ['flat', 200], ['ferry', 240, 0], ['flat', 130], ['lift', 130], ['up', 260], ['flat', 120],
      ['jelly', 130], ['up', 110], ['flat', 80], ['slope', 120, 110],
    ],
  },
]
const HOLES = ['ferry', 'knobs', 'planks', 'orbit']
const SLOPE_GADGETS = ['gust', 'snowballs']
const SHAPES = {
  hill: (k) => Math.sin(k * Math.PI) ** 2,
  waves: (k) => (1 - Math.cos(k * Math.PI * 6)) / 2,
  dip: (k) => -(Math.sin(k * Math.PI) ** 2),
  crags: (k) => [0, 0.6, 0.15, 1, 0.3, 0.75, 0][Math.round(k * 6)],
}
const SHAPE_STEPS = { hill: 10, waves: 24, dip: 10, crags: 6 }

// 조형물의 부딪히는 모양. 땅 위 가운데가 (0, 0)이고 겹치는 볼록 도형으로 만든다.
const round = (cx, cy, r) =>
  Array.from({ length: 14 }, (_, i) => [cx + Math.cos((i * Math.PI) / 7) * r, cy + Math.sin((i * Math.PI) / 7) * r])
export const PROPS = {
  log: [round(0, 16, 26)],
  stump: [[[-46, -8], [46, -8], [32, 46], [-32, 46]]],
  column: [[[-68, -8], [68, -8], [68, 26], [60, 34], [-60, 34], [-68, 26]]],
  snowman: [round(0, 20, 27), round(0, 56, 18)],
  gem: [[[-34, -8], [26, -8], [40, 26], [14, 62], [-30, 40]]],
}

const EXIT_WIDTH = 270 // 위층으로 오르는 장치가 놓이는 단계 끝의 평지
const EXIT_RISE = 238
const EXIT_GAP = 155 // 벽과 위층 가장자리 사이
const SUMMIT_WIDTH = 300
// 도구 길이(REACH_MAX)보다 두꺼워야 도구 끝이 바닥 밑으로 넘어가 끼지 않는다.
// 위층이 시작되는 곳만 아래에서 올라올 자리를 남기려고 얇게 한다.
const THICKNESS = [50, 80, 120, 165]
const KNOB_RADIUS = 18
const OUTSIDE = 700
const DEPTH = 500

export const SUMMIT = STAGES.reduce((sum, { rise }) => sum + rise, 0) * UNITS_PER_METER
export const SUMMIT_METERS = SUMMIT / UNITS_PER_METER

function layPath() {
  const nodes = [] // 단계별 지면: { x0, y0, x1, y1, kind }
  let y = 0
  let goal = 0
  STAGES.forEach(({ moves, rise, exit, nets, length: limit = WORLD_WIDTH }, zone) => {
    const last = zone === STAGES.length - 1
    const start = zone ? EXIT_GAP : 0
    const length = moves.reduce((sum, [type, n]) => sum + (type === 'up' ? 0 : n), 0)
    const room = limit - start
    // 남는 길이는 평지를 고르게 늘려 채운다.
    const inner = moves.filter(([type]) => type === 'flat').reduce((sum, [, n]) => sum + n, 0)
    const stretch = 1 + (room - length - (last ? SUMMIT_WIDTH : EXIT_WIDTH)) / inner
    const climb = moves.reduce((sum, [type, a, b]) => sum + (type === 'up' ? a : SHAPES[type] ? 0 : (b ?? 0)), 0)
    goal += rise * UNITS_PER_METER
    const lift = (goal - (last ? 0 : EXIT_RISE) - y) / climb
    const segments = []
    const gadgets = []
    let f = start
    for (const [i, [type, a, b]] of moves.entries()) {
      if (type === 'up') y += a * lift
      else if (SHAPES[type]) {
        const steps = SHAPE_STEPS[type]
        const at = (n) => y + SHAPES[type](n / steps) * b
        for (let n = 0; n < steps; n++) {
          const f0 = f + (a * n) / steps
          segments.push({ kind: 'slope', f0, f1: f0 + a / steps, y0: at(n), y1: at(n + 1) })
        }
        f += a
      } else {
        const width = type === 'flat' ? a * stretch : a
        const dy = (b ?? 0) * lift
        const plain = ['flat', 'slope', 'ice'].includes(type)
        const kind = plain ? type : HOLES.includes(type) ? 'hole' : SLOPE_GADGETS.includes(type) ? 'slope' : 'flat'
        segments.push({ kind, f0: f, f1: f + width, y0: y, y1: y + dy })
        if (kind !== type) {
          // 바람기둥과 엘리베이터는 바로 뒤의 턱 높이까지 올려 준다.
          const wall = moves[i + 1]?.[0] === 'up' ? moves[i + 1][1] * lift : 0
          gadgets.push({ type, f: f + width / 2, width, y, dy, wall })
          if (nets && kind === 'hole') gadgets.push({ type: 'net', f: f + width / 2, width, y, dy, wall })
        }
        f += width
        y += dy
      }
    }
    if (!last) {
      segments.push({ kind: 'flat', f0: f, f1: WORLD_WIDTH, y0: y, y1: y })
      // 위층은 뒤쪽으로 이어지므로 반대로 밀어 준다.
      gadgets.push({ type: exit, f: WORLD_WIDTH - EXIT_GAP / 2, width: EXIT_GAP - 10, y, dy: 0, wall: EXIT_RISE, exit: true })
    } else {
      segments.push({ kind: 'flat', f0: f, f1: f + SUMMIT_WIDTH, y0: y, y1: y })
      // 별을 지나쳐 떨어지지 않도록 뒤를 막는다.
      f += SUMMIT_WIDTH
      segments.push({ kind: 'pillar', f0: f, f1: f + 90, y0: y + 900, y1: y + 900 })
    }
    nodes.push({ zone, forward: zone % 2 === 0, segments, gadgets })
    y = goal
  })
  return nodes
}

function build() {
  const blocks = []
  const islands = []
  const ledges = []
  const signs = []
  const gadgets = []
  const platforms = []
  for (const { zone, forward, segments, gadgets: placed } of layPath()) {
    const at = (f) => (forward ? f : WORLD_WIDTH - f)
    const dir = forward ? 1 : -1
    for (const { type, f, width, y, dy, wall, exit } of placed) {
      const x = at(f)
      const out = exit ? -dir : dir
      if (type === 'ferry') {
        const w = 112
        platforms.push({ type, x, y, dir, w, travel: width - w, rise: dy })
      } else if (type === 'lift') {
        platforms.push({ type, x, y: y + 4, dir, w: width - 6, rise: wall })
      } else if (type === 'turtle') {
        const w = 84
        platforms.push({ type, x, y: y + 40, dir, w, travel: width - w })
      } else if (type === 'cloud') {
        for (let i = 0; i < 3; i++) {
          platforms.push({ type, x, y: y - 10, dir, w: 104, rise: wall + 40, phase: i / 3 })
        }
      } else if (type === 'orbit') {
        const radius = width / 2 - 55
        for (let i = 0; i < 4; i++) {
          platforms.push({ type, x, y: y + dy / 2, dir, w: 78, radius, phase: (i * Math.PI) / 2 })
        }
        gadgets.push({ type, x, y: y + dy / 2, dir, radius })
      } else if (type === 'planks') {
        const w = width / 3 - 14
        for (let i = 0; i < 3; i++) {
          platforms.push({ type: 'plank', x: x + dir * (i - 1) * (width / 3), y: y + (dy * (i + 0.5)) / 3, dir, w })
        }
      } else if (type === 'knobs') {
        const knob = { type, x, y: y + 112, radius: KNOB_RADIUS }
        gadgets.push(knob)
        blocks.push({
          kind: 'rock',
          points: Array.from({ length: 12 }, (_, i) => ({
            x: knob.x + Math.cos((i * Math.PI) / 6) * KNOB_RADIUS,
            y: knob.y + Math.sin((i * Math.PI) / 6) * KNOB_RADIUS,
          })),
        })
      } else {
        gadgets.push({ type, x, y, dir: out, width, dy, wall, exit })
        for (const points of PROPS[type] ?? []) {
          blocks.push({ kind: 'rock', points: points.map(([px, py]) => ({ x: x + px, y: y + py })) })
        }
      }
    }
    // 경계마다 바닥 두께를 정한다. 계단에서는 낮은 쪽을 기준으로 한다.
    const under = (i) => {
      if (zone === 0) return -DEPTH
      const before = segments[i - 1]
      const after = segments[i]
      const heights = []
      if (before && before.kind !== 'hole') heights.push(before.y1)
      if (after && after.kind !== 'hole') heights.push(after.y0)
      return Math.min(...heights) - THICKNESS[Math.min(i, THICKNESS.length - 1)]
    }
    let island = null
    segments.forEach((s, i) => {
      if (s.kind === 'hole') {
        island = null
        return
      }
      if (!island) {
        island = { zone, top: [], bottom: [] }
        islands.push(island)
        island.bottom.push({ x: at(s.f0), y: under(i) })
      }
      const kind = s.kind === 'ice' ? 'ice' : 'rock'
      island.top.push({ x: at(s.f0), y: s.y0, kind }, { x: at(s.f1), y: s.y1, kind })
      island.bottom.push({ x: at(s.f1), y: under(i + 1) })
      blocks.push({
        kind,
        points: [
          { x: at(s.f0), y: under(i) },
          { x: at(s.f1), y: under(i + 1) },
          { x: at(s.f1), y: s.y1 },
          { x: at(s.f0), y: s.y0 },
        ],
      })
      if (s.kind === 'flat') {
        ledges.push({
          zone,
          forward,
          y: s.y0,
          kind: 'ledge',
          left: Math.min(at(s.f0), at(s.f1)),
          right: Math.max(at(s.f0), at(s.f1)),
        })
      }
    })
    const first = segments[0]
    signs.push({ x: at(first.f0 + 75), y: first.y0, turn: forward ? 0 : Math.PI })
    if (zone < STAGES.length - 1) {
      const end = segments.at(-1)
      signs.push({ x: at(end.f0 + 50), y: end.y0, turn: Math.PI / 2 })
    }
  }
  const wall = (x0, x1) => ({
    kind: 'rock',
    points: [
      { x: x0, y: -DEPTH },
      { x: x1, y: -DEPTH },
      { x: x1, y: SUMMIT + 1500 },
      { x: x0, y: SUMMIT + 1500 },
    ],
  })
  const walls = [wall(-OUTSIDE, 0), wall(WORLD_WIDTH, WORLD_WIDTH + OUTSIDE)]
  const stages = STAGES.map(({ name, tip }, zone) => ({
    name,
    tip,
    final: zone === STAGES.length - 1,
    y: ledges.find((ledge) => ledge.zone === zone).y,
  }))
  return { blocks: [...blocks, ...walls], islands, walls, ledges, signs, stages, gadgets, platforms }
}

export const TERRAIN = build()

const altar = TERRAIN.ledges.at(-1)
export const STAR = { x: (altar.left + altar.right) / 2, y: SUMMIT + 96, radius: 40 }
