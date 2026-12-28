import { createNickname } from './nickname'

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

const NICKNAME_KEY = 'prouda:climb-nickname'
// 코스가 바뀌기 전의 최고 기록과 섞이지 않도록 키를 따로 쓴다.
const RECORD_KEY = 'crag:trail2-record'
const MUTED_KEY = 'crag:muted'

export function loadNickname() {
  const saved = read(NICKNAME_KEY)
  if (saved) return saved
  return renewNickname()
}

export function renewNickname() {
  const nickname = createNickname()
  write(NICKNAME_KEY, nickname)
  return nickname
}

export const loadMuted = () => read(MUTED_KEY) === '1'
export const saveMuted = (muted) => write(MUTED_KEY, muted ? '1' : '0')

// sent: 서버에 저장된 최고 높이, unsentClears: 아직 저장하지 못한 클리어 시간(초), fastest: 가장 빠른 클리어(초)
const EMPTY = { best: 0, sent: 0, unsentClears: [], fastest: null }

// 계정마다 기록을 따로 둔다. 게스트는 null이다.
let owner = null
export const setRecordOwner = (id) => {
  owner = id
}
const recordKey = () => (owner ? `${RECORD_KEY}:${owner}` : RECORD_KEY)

export function loadRecord() {
  try {
    return { ...EMPTY, ...JSON.parse(read(recordKey())) }
  } catch {
    return EMPTY
  }
}

export function saveRecord(patch) {
  const next = { ...loadRecord(), ...patch }
  write(recordKey(), JSON.stringify(next))
  return next
}

// 게스트로 세운 기록을 처음 로그인한 계정으로 옮긴다. 두 계정이 나눠 갖지 않도록 게스트 기록은 비운다.
export function adoptGuestRecord(id) {
  setRecordOwner(null)
  const guest = loadRecord()
  if (guest.best > 0) {
    write(RECORD_KEY, JSON.stringify(EMPTY))
    renewNickname()
  }
  setRecordOwner(id)
  if (guest.best === 0) return
  const mine = loadRecord()
  const clears = guest.fastest === null ? guest.unsentClears : [guest.fastest]
  const times = [guest.fastest, mine.fastest].filter((time) => time !== null)
  saveRecord({
    best: Math.max(guest.best, mine.best),
    unsentClears: [...mine.unsentClears, ...clears],
    fastest: times.length ? Math.min(...times) : null,
  })
}

// 게스트로 시작했는지는 탭을 닫을 때까지만 기억해, 다음에 열면 다시 로그인 화면이 나온다.
const GUEST_KEY = 'crag:guest'

export function loadGuest() {
  try {
    return sessionStorage.getItem(GUEST_KEY) === '1'
  } catch {
    return false
  }
}

export function saveGuest(guest) {
  try {
    if (guest) sessionStorage.setItem(GUEST_KEY, '1')
    else sessionStorage.removeItem(GUEST_KEY)
  } catch {
    // 저장할 수 없으면 새로고침할 때 다시 묻는다.
  }
}
