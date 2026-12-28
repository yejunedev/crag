import { useCallback, useEffect, useRef, useState } from 'react'
import Account from './components/Account'
import Game from './components/Game'
import Info from './components/Info'
import Link from './components/Link'
import Ranking from './components/Ranking'
import Title from './components/Title'
import Toast from './components/Toast'
import { usePlayer } from './lib/player'
import './App.css'

const TITLES = {
  '/': 'CRAG - 뚫어뻥으로 오르는 슬라임 등반 게임',
  '/ranking': '랭킹 - CRAG',
  '/account': '내 계정 - CRAG',
  '/about': '게임 소개 - CRAG',
  '/faq': '이용 가이드 - CRAG',
  '/privacy': '개인정보처리방침 - CRAG',
}

const currentPath = () => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  return path in TITLES ? path : '/'
}

export default function App() {
  const [path, setPath] = useState(currentPath)
  const [toast, setToast] = useState(null)
  const { user, canPlay } = usePlayer()
  const restartRef = useRef(null)
  const isGame = path === '/' && canPlay
  // 로그인하지 않았으면 게임 위에 첫 화면을 겹쳐 보여준다.
  const isTitle = (path === '/' && !canPlay) || (path === '/account' && !user)

  const notify = useCallback((message) => setToast({ message, key: Date.now() }), [])
  const clearToast = useCallback(() => setToast(null), [])

  const navigate = (to) => {
    if (to !== window.location.pathname) window.history.pushState(null, '', to)
    setPath(to)
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    const onPopState = () => setPath(currentPath())
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])

  useEffect(() => {
    document.title = TITLES[path]
  }, [path])

  return (
    <>
      {/* 안내를 보고 돌아와도 오르던 위치가 남도록 게임은 숨기기만 한다. */}
      <Game hidden={!isGame && !isTitle} intro={isTitle} navigate={navigate} restartRef={restartRef} />
      {isTitle && (
        <Title key={path} initialMode={path === '/' ? 'menu' : 'login'} navigate={navigate} notify={notify} />
      )}
      {!isGame && !isTitle && (
        <div className="page">
          <header className="page-top">
            <Link to="/" navigate={navigate} className="logo">
              CRAG
            </Link>
            <nav aria-label="메뉴">
              <Link to="/ranking" navigate={navigate} aria-current={path === '/ranking' ? 'page' : undefined}>
                랭킹
              </Link>
              <Link to="/account" navigate={navigate} aria-current={path === '/account' ? 'page' : undefined}>
                {user ? '내 계정' : '로그인'}
              </Link>
              <Link to="/" navigate={navigate}>
                게임으로
              </Link>
            </nav>
          </header>
          <main>
            {path === '/ranking' && (
              <Ranking
                navigate={navigate}
                onRestart={() => {
                  restartRef.current()
                  navigate('/')
                }}
              />
            )}
            {path === '/account' && <Account user={user} notify={notify} />}
            {path !== '/ranking' && path !== '/account' && <Info path={path} navigate={navigate} />}
          </main>
          {(path === '/ranking' || path === '/account') && (
            <footer className="page-foot">
              <Link to="/about" navigate={navigate}>소개</Link>
              <Link to="/faq" navigate={navigate}>이용 가이드</Link>
              <Link to="/privacy" navigate={navigate}>개인정보처리방침</Link>
            </footer>
          )}
        </div>
      )}
      {toast && <Toast key={toast.key} message={toast.message} onDone={clearToast} />}
    </>
  )
}
