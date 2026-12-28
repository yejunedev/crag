import { useCallback, useEffect, useRef, useState } from 'react'
import Account from './components/Account'
import Game from './components/Game'
import Info from './components/Info'
import NotFound from './components/NotFound'
import PageShell from './components/PageShell'
import Ranking from './components/Ranking'
import Title from './components/Title'
import Toast from './components/Toast'
import { NOT_FOUND, PAGES } from './lib/pages'
import { usePlayer } from './lib/player'
import './App.css'

const currentPath = () => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  return Object.hasOwn(PAGES, path) ? path : NOT_FOUND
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
    document.title = PAGES[path].title
    document.querySelector('meta[name="description"]').content = PAGES[path].description
  }, [path])

  return (
    <>
      {/* 안내를 보고 돌아와도 오르던 위치가 남도록 게임은 숨기기만 한다. */}
      <Game hidden={!isGame && !isTitle} intro={isTitle} navigate={navigate} restartRef={restartRef} />
      {isTitle && (
        <Title key={path} initialMode={path === '/' ? 'menu' : 'login'} navigate={navigate} notify={notify} />
      )}
      {!isGame && !isTitle && (
        <PageShell path={path} user={user} navigate={navigate}>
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
          {path === NOT_FOUND && <NotFound navigate={navigate} />}
          {!['/ranking', '/account', NOT_FOUND].includes(path) && <Info path={path} navigate={navigate} />}
        </PageShell>
      )}
      {toast && <Toast key={toast.key} message={toast.message} onDone={clearToast} />}
    </>
  )
}
