import { WORLD_WIDTH } from '../game/config'
import { SUMMIT_METERS } from '../game/terrain'
import { authReady } from './auth'
import { loadNickname, loadRecord, saveRecord } from './storage'
import { supabase } from './supabase'

async function run(buildQuery) {
  if (!supabase) throw new Error('Supabase 환경 변수가 없습니다.')
  const { data, error } = await buildQuery(supabase)
  if (error) {
    console.error('[supabase]', error.code, error.message)
    throw error
  }
  return data
}

// kind: 'fastest' | 'highest'. 100위까지와 내 순위가 함께 온다.
export const fetchRanking = (kind) =>
  run((db) => db.rpc('ranking', { kind, guest_name: loadNickname() }))

const insertScore = (maxHeight, clearTime) =>
  run((db) =>
    db.from('scores').insert({
      nickname: loadNickname(),
      max_height: maxHeight,
      clear_time_sec: clearTime,
    }),
  )

let sending = null

async function sendAll() {
  // 로그인 상태를 알기 전에 올리면 게스트 기록이 계정에 섞인다.
  await authReady
  while (loadRecord().unsentClears.length > 0) {
    const [time] = loadRecord().unsentClears
    await insertScore(SUMMIT_METERS, time)
    const { unsentClears, sent } = loadRecord()
    saveRecord({ unsentClears: unsentClears.slice(1), sent: Math.max(sent, SUMMIT_METERS) })
  }
  const { best, sent } = loadRecord()
  if (best > sent) {
    await insertScore(best, null)
    saveRecord({ sent: best })
  }
}

// 저장하지 못한 기록을 올린다. 실패하면 기록이 남아 있어 다음 호출 때 다시 시도한다.
export function syncRecords() {
  sending ??= sendAll().finally(() => {
    sending = null
  })
  return sending
}

// 올리는 중인 기록이 끝나기를 기다린다.
export const settleRecords = () => (sending ? sending.catch(() => {}) : Promise.resolve())

// falls.x_pos는 0~400만 받으므로 맵 너비를 그 범위로 줄여 저장한다.
export const recordFall = ({ x, meters }) =>
  run((db) =>
    db.from('falls').insert({
      x_pos: Math.min(400, Math.max(0, Math.round((x / WORLD_WIDTH) * 400))),
      height: Math.round(meters),
    }),
  )

export async function fetchFallSpots() {
  const rows = await run((db) => db.from('fall_spots').select('height,count'))
  return rows.map(({ height, count }) => ({ meters: height, count }))
}
