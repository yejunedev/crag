// localStorage가 막힌 환경(일부 시크릿 모드 등)에서는 메모리로 대신한다.
const memory = new Map()

function read(key) {
  try {
    return localStorage.getItem(key)
  } catch {
    return memory.get(key) ?? null
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, value)
  } catch {
    memory.set(key, value)
  }
}

const LAST_POST_KEY = 'prouda:lastPostAt'
export const LIKED_KEY = 'prouda:liked'
export const REPORTED_KEY = 'prouda:reported'
export const COOLDOWN_MS = 60_000

export function readIds(key) {
  try {
    const ids = JSON.parse(read(key) ?? '[]')
    return Array.isArray(ids) ? ids : []
  } catch {
    return []
  }
}

// 이미 있는 id면 false를 돌려줘 중복 요청을 막는다.
export function addId(key, id) {
  const ids = readIds(key)
  if (ids.includes(id)) return false
  write(key, JSON.stringify([...ids, id]))
  return true
}

export function removeId(key, id) {
  write(key, JSON.stringify(readIds(key).filter((item) => item !== id)))
}

export function markPosted() {
  write(LAST_POST_KEY, String(Date.now()))
}

export function cooldownLeft() {
  const elapsed = Date.now() - Number(read(LAST_POST_KEY) ?? 0)
  // 기기 시계가 뒤로 돌아간 경우 영원히 막히지 않게 한다.
  if (elapsed < 0) return 0
  return Math.max(0, COOLDOWN_MS - elapsed)
}
