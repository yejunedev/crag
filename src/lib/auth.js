import { useSyncExternalStore } from 'react'
import { settleRecords, syncRecords } from './records'
import { adoptGuestRecord, loadGuest, loadRecord, saveGuest, saveRecord, setRecordOwner } from './storage'
import { supabase } from './supabase'

// 띄어쓰기를 막아 게스트 이름과 겹치지 않게 한다. account_setup.sql의 검사와 맞아야 한다.
export const NICKNAME_RULE = /^[가-힣A-Za-z0-9]{2,10}$/

export const LOGIN_ID_RULE = /^[a-z0-9]{4,10}$/

// Supabase Auth는 이메일이 있어야 해서 아이디를 우리 프로젝트 주소의 이메일 모양으로 바꿔 쓴다.
// 메일을 받을 수 없는 주소라 남이 비밀번호 재설정 메일을 가로챌 수 없다.
// 이 주소가 바뀌면 기존 계정으로 로그인할 수 없으니 바꾸지 않는다.
const emailOf = (loginId) => `${loginId}@${new URL(import.meta.env.VITE_SUPABASE_URL.trim()).hostname}`

// guest: 게스트로 시작하기를 눌렀는지
// user: null(로그인 안 함) | { id, loginId, nickname }. 이름을 아직 못 정한 계정은 nickname이 null이다.
let state = { ready: false, user: null, guest: loadGuest() }
const listeners = new Set()

function update(patch) {
  state = { ...state, ...patch }
  for (const listener of listeners) listener()
}

export const useAuth = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )

const MESSAGES = {
  invalid_credentials: '아이디나 비밀번호가 맞지 않아요.',
  user_already_exists: '이미 있는 아이디예요. 다른 아이디를 골라 주세요.',
  email_exists: '이미 있는 아이디예요. 다른 아이디를 골라 주세요.',
  weak_password: '비밀번호가 너무 쉬워요. 8자 이상으로 더 어렵게 정해 주세요.',
  over_request_rate_limit: '너무 자주 시도했어요. 잠시 뒤에 다시 시도해 주세요.',
  signup_disabled: '지금은 새로 가입할 수 없어요.',
  23505: '이미 있는 이름이에요. 다른 이름을 골라 주세요.',
  23514: '사용할 수 없는 이름이에요. 다른 이름을 골라 주세요.',
}

// 화면에 그대로 보여줄 수 있는 오류로 바꾼다.
function check({ data, error }) {
  if (!error) return data
  console.error('[supabase]', error.code, error.message)
  throw new Error(MESSAGES[error.code] ?? '연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
}

const client = () => {
  if (!supabase) throw new Error('연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요.')
  return supabase
}

async function loadProfile(id) {
  const rows = check(await client().from('profiles').select('user_id,nickname').eq('user_id', id))
  return rows[0]?.nickname ?? null
}

// 처음에는 아이디를 이름으로 쓴다. 쓸 수 없는 이름이면 null로 두고 다시 묻는다.
async function claimNickname(nickname) {
  if (!NICKNAME_RULE.test(nickname ?? '')) return null
  const { error } = await client().from('profiles').insert({ nickname })
  return error ? null : nickname
}

// 기록 주인을 바꾸기 전에 올리던 기록을 끝내야 다른 사람 이름으로 올라가지 않는다.
async function switchTo(user) {
  // 시작할 때는 기록 올리기가 로그인 확인을 기다리는 중이라 서로 기다리지 않게 한다.
  if (state.ready) await settleRecords()
  setRecordOwner(user?.id ?? null)
  if (user) saveGuest(false)
  update({ ready: true, user, guest: user ? false : state.guest })
  if (user?.nickname) await startRecording(user)
}

async function startRecording({ id }) {
  adoptGuestRecord(id)
  try {
    const rows = check(await client().rpc('ranking', { kind: 'highest' }))
    const mine = rows.find((row) => row.is_me)?.value ?? 0
    const { best, sent } = loadRecord()
    saveRecord({ best: Math.max(best, mine), sent: Math.max(sent, mine) })
  } catch {
    // 다른 기기의 기록을 못 가져와도 게임은 할 수 있다.
  }
  update({ user: { ...state.user } })
  syncRecords().catch(() => {})
}

async function enter(authUser) {
  const loginId = authUser.email.split('@')[0]
  let nickname = null
  try {
    nickname = (await loadProfile(authUser.id)) ?? (await claimNickname(loginId))
  } catch (error) {
    await switchTo(null)
    throw error
  }
  await switchTo({ id: authUser.id, loginId, nickname })
}

async function start() {
  try {
    const { data } = await client().auth.getSession()
    if (data.session) await enter(data.session.user)
  } catch {
    // 로그인 정보를 못 읽으면 게스트로 시작한다.
  }
  update({ ready: true })
  // 다른 탭에서 로그아웃했거나 로그인이 만료된 경우
  supabase?.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && state.user) setTimeout(() => switchTo(null))
  })
}
export const authReady = start()

export function playAsGuest() {
  saveGuest(true)
  update({ guest: true })
}

export async function signIn(loginId, password) {
  const { user } = check(await client().auth.signInWithPassword({ email: emailOf(loginId), password }))
  await enter(user)
}

export async function signUp(loginId, password) {
  // 남이 랭킹 이름으로 쓰는 아이디는 받지 않는다.
  if (check(await client().rpc('nickname_taken', { name: loginId }))) throw new Error(MESSAGES.user_already_exists)
  const { user, session } = check(await client().auth.signUp({ email: emailOf(loginId), password }))
  // Supabase의 Confirm email이 켜져 있으면 확인할 메일이 없어 가입을 끝낼 수 없다.
  if (!session) throw new Error('지금은 가입할 수 없어요. 잠시 뒤에 다시 시도해 주세요.')
  await enter(user)
}

export async function signOut() {
  await settleRecords()
  await client().auth.signOut({ scope: 'local' })
  await switchTo(null)
}

export async function saveNickname(nickname) {
  const { user } = state
  const profiles = client().from('profiles')
  check(await (user.nickname ? profiles.update({ nickname }).eq('user_id', user.id) : profiles.insert({ nickname })))
  const isNew = !user.nickname
  update({ user: { ...user, nickname } })
  if (isNew) await startRecording(user)
}

export async function deleteAccount() {
  await settleRecords()
  check(await client().rpc('delete_my_account'))
  saveRecord({ best: 0, sent: 0, unsentClears: [], fastest: null })
  await client().auth.signOut({ scope: 'local' })
  await switchTo(null)
}
