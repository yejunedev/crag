import { useState } from 'react'
import { LOGIN_ID_RULE, playAsGuest, signIn, signUp } from '../lib/auth'
import { usePlayer } from '../lib/player'
import { useSubmit } from '../lib/useSubmit'
import { ErrorText, Field, NicknameForm } from './Form'
import Link from './Link'

const LOGIN_ID_HINT = '영문 소문자, 숫자 4~10자.'

function EntryForm({ joining, navigate, notify }) {
  const [loginId, setLoginId] = useState('')
  const [password, setPassword] = useState('')
  const { busy, error, submit } = useSubmit(async () => {
    if (!joining) {
      await signIn(loginId, password)
    } else {
      if (!LOGIN_ID_RULE.test(loginId)) throw new Error(`아이디를 다시 확인해 주세요. ${LOGIN_ID_HINT}`)
      await signUp(loginId, password)
      notify('가입했어요. 랭킹 이름은 내 계정에서 바꿀 수 있어요.')
    }
    navigate('/')
  })

  return (
    <form onSubmit={submit}>
      <Field
        label="아이디"
        hint={joining ? `${LOGIN_ID_HINT} 처음에는 랭킹에 이 아이디로 보여요.` : undefined}
        value={loginId}
        onChange={(event) => setLoginId(event.target.value.trim().toLowerCase())}
        maxLength={10}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
      />
      <Field
        label="비밀번호"
        hint={joining ? '8자 이상. 잊으면 다시 찾을 수 없으니 꼭 기억해 주세요.' : undefined}
        type="password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        minLength={joining ? 8 : undefined}
        autoComplete={joining ? 'new-password' : 'current-password'}
      />
      {joining && (
        <label className="agree">
          <input type="checkbox" required />
          <span>
            만 14세 이상이고{' '}
            <Link to="/privacy" navigate={navigate}>
              개인정보처리방침
            </Link>
            에 동의해요.
          </span>
        </label>
      )}
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="primary" disabled={busy}>
        {busy ? '잠시만요…' : joining ? '가입하고 시작' : '로그인'}
      </button>
    </form>
  )
}

// 게임 화면 위에 겹쳐 보이는 첫 화면. mode: 'menu' | 'login' | 'join'
export default function Title({ initialMode, navigate, notify }) {
  const { ready, user } = usePlayer()
  const [mode, setMode] = useState(initialMode)

  return (
    <div className="title">
      <header className="title-logo">
        <h1 aria-label="CRAG">
          {[...'CRAG'].map((letter) => (
            <span key={letter} aria-hidden="true">
              {letter}
            </span>
          ))}
        </h1>
        <p>뚫어뻥 하나로 별까지</p>
      </header>

      <main>
        {!ready && <p role="status">불러오는 중…</p>}
        {ready && user && (
          <div className="title-panel">
            <h2>이름을 정해 주세요</h2>
            <NicknameForm current={null} notify={notify} />
          </div>
        )}
        {ready && !user && mode === 'menu' && (
          <div className="title-menu">
            <button
              type="button"
              className="title-button is-main"
              onClick={() => {
                playAsGuest()
                navigate('/')
              }}
            >
              게스트로 시작
            </button>
            <button type="button" className="title-button" onClick={() => setMode('login')}>
              로그인
            </button>
            <button type="button" className="text-button" onClick={() => setMode('join')}>
              처음이에요. 가입할래요
            </button>
          </div>
        )}
        {ready && !user && mode !== 'menu' && (
          <div className="title-panel">
            <h2>{mode === 'join' ? '회원가입' : '로그인'}</h2>
            <EntryForm key={mode} joining={mode === 'join'} navigate={navigate} notify={notify} />
            <div className="title-switch">
              <button type="button" className="text-button" onClick={() => setMode('menu')}>
                뒤로
              </button>
              <button type="button" className="text-button" onClick={() => setMode(mode === 'join' ? 'login' : 'join')}>
                {mode === 'join' ? '이미 계정이 있어요' : '가입할래요'}
              </button>
            </div>
          </div>
        )}
      </main>

      <footer className="page-foot">
        <Link to="/ranking" navigate={navigate}>랭킹</Link>
        <Link to="/about" navigate={navigate}>소개</Link>
        <Link to="/faq" navigate={navigate}>이용 가이드</Link>
        <Link to="/privacy" navigate={navigate}>개인정보처리방침</Link>
      </footer>
    </div>
  )
}
