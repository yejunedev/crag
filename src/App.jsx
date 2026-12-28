import { useCallback, useEffect, useRef, useState } from 'react'
import Best from './components/Best'
import Compose from './components/Compose'
import Dialog from './components/Dialog'
import Feed from './components/Feed'
import { HomeIcon, InfoIcon, PlusIcon, TrophyIcon } from './components/Icons'
import Info from './components/Info'
import Link from './components/Link'
import Post from './components/Post'
import StoryBar from './components/StoryBar'
import Toast from './components/Toast'
import { fetchFeed, fetchTodayBest, incrementLikes, PAGE_SIZE, reportPost } from './lib/posts'
import { addId, LIKED_KEY, readIds, removeId, REPORTED_KEY } from './lib/storage'
import './App.css'

const TITLES = {
  '/': 'Prouda(프라우다) - 익명으로 남기는 소소한 자랑',
  '/best': '오늘의 베스트 - Prouda',
  '/about': '서비스 소개 - Prouda',
  '/faq': '이용 가이드 - Prouda',
  '/privacy': '개인정보처리방침 - Prouda',
}
const LOADING = { status: 'loading', posts: [], hasMore: false, loadingMore: false }
const EMPTY_DRAFT = { content: '', category: '', photo: null }

const currentPath = () => {
  const path = window.location.pathname.replace(/\/+$/, '') || '/'
  return path in TITLES ? path : '/'
}

const changeLikes = (list, id, amount) => ({
  ...list,
  posts: list.posts.map((post) =>
    post.id === id ? { ...post, likes_count: post.likes_count + amount } : post,
  ),
})

export default function App() {
  const [path, setPath] = useState(currentPath)
  const [category, setCategory] = useState(null)
  const [feed, setFeed] = useState(LOADING)
  const [best, setBest] = useState(LOADING)
  const [likedIds, setLikedIds] = useState(() => readIds(LIKED_KEY))
  const [composing, setComposing] = useState(false)
  const [draft, setDraft] = useState(EMPTY_DRAFT)
  const [openPost, setOpenPost] = useState(null)
  const [reporting, setReporting] = useState(null)
  const [toast, setToast] = useState(null)
  const feedRequest = useRef(0)
  const bestRequest = useRef(0)

  const notify = (message) => setToast({ message, key: Date.now() })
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

  // 카테고리를 빠르게 바꿀 때 늦게 도착한 이전 응답은 버린다.
  const loadFeed = useCallback(async (nextCategory) => {
    const request = ++feedRequest.current
    setFeed(LOADING)
    try {
      const posts = await fetchFeed({ category: nextCategory })
      if (request !== feedRequest.current) return
      setFeed({ status: 'ready', posts, hasMore: posts.length === PAGE_SIZE, loadingMore: false })
    } catch {
      if (request === feedRequest.current) setFeed({ ...LOADING, status: 'error' })
    }
  }, [])

  const loadBest = useCallback(async () => {
    const request = ++bestRequest.current
    try {
      const posts = await fetchTodayBest()
      if (request === bestRequest.current) setBest({ status: 'ready', posts })
    } catch {
      if (request === bestRequest.current) setBest({ status: 'error', posts: [] })
    }
  }, [])

  useEffect(() => {
    loadFeed(null)
  }, [loadFeed])

  // 탭을 옮기거나 앱으로 돌아올 때 새로 불러와 자정이 지난 순위가 남지 않게 한다.
  useEffect(() => {
    if (path !== '/' && path !== '/best') return
    loadBest()
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadBest()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [path, loadBest])

  const selectCategory = (value) => {
    setCategory(value)
    loadFeed(value)
  }

  const loadMore = async () => {
    const request = feedRequest.current
    setFeed((prev) => ({ ...prev, loadingMore: true }))
    try {
      const posts = await fetchFeed({ category, before: feed.posts.at(-1).created_at })
      if (request !== feedRequest.current) return
      setFeed((prev) => ({
        ...prev,
        posts: [...prev.posts, ...posts],
        hasMore: posts.length === PAGE_SIZE,
        loadingMore: false,
      }))
    } catch {
      if (request !== feedRequest.current) return
      setFeed((prev) => ({ ...prev, loadingMore: false }))
      notify('더 불러오지 못했어요.')
    }
  }

  const applyLike = (id, amount) => {
    setLikedIds(readIds(LIKED_KEY))
    setFeed((prev) => changeLikes(prev, id, amount))
    setBest((prev) => changeLikes(prev, id, amount))
    setOpenPost((prev) =>
      prev?.id === id ? { ...prev, likes_count: prev.likes_count + amount } : prev,
    )
  }

  const like = async ({ id }) => {
    if (!addId(LIKED_KEY, id)) {
      setLikedIds(readIds(LIKED_KEY))
      return
    }
    applyLike(id, 1)
    try {
      await incrementLikes(id)
    } catch {
      removeId(LIKED_KEY, id)
      applyLike(id, -1)
      notify('좋아요를 반영하지 못했어요.')
    }
  }

  const askReport = (post) => {
    if (readIds(REPORTED_KEY).includes(post.id)) notify('이미 신고한 글이에요.')
    else setReporting(post)
  }

  const confirmReport = async () => {
    const { id } = reporting
    setReporting(null)
    if (!addId(REPORTED_KEY, id)) return
    try {
      await reportPost(id)
      notify('신고했어요. 알려주셔서 고마워요.')
    } catch {
      removeId(REPORTED_KEY, id)
      notify('신고하지 못했어요. 잠시 후 다시 시도해 주세요.')
    }
  }

  const handlePosted = () => {
    setComposing(false)
    setDraft(EMPTY_DRAFT)
    navigate('/')
    selectCategory(null)
    loadBest()
    notify('자랑을 올렸어요.')
  }

  const openCompose = () => setComposing(true)
  const openFromBest = (id) => setOpenPost(best.posts.find((post) => post.id === id))
  const isInfo = path !== '/' && path !== '/best'

  return (
    <div className="app">
      <header className="top">
        <Link to="/" navigate={navigate} className="logo">
          Prouda
        </Link>
        <button type="button" className="icon-button" onClick={openCompose} aria-label="글쓰기">
          <PlusIcon />
        </button>
        <Link to="/about" navigate={navigate} className="icon-button" aria-label="소개와 이용 가이드">
          <InfoIcon />
        </Link>
      </header>

      <main>
        {path === '/' && (
          <>
            <h1 className="sr-only">최신 자랑</h1>
            <StoryBar best={best} onOpen={openFromBest} onCompose={openCompose} />
            <Feed
              feed={feed}
              category={category}
              onCategory={selectCategory}
              likedIds={likedIds}
              onLike={like}
              onReport={askReport}
              onRetry={() => {
                loadFeed(category)
                loadBest()
              }}
              onMore={loadMore}
              onCompose={openCompose}
            />
          </>
        )}
        {path === '/best' && (
          <Best best={best} onOpen={openFromBest} onRetry={loadBest} onCompose={openCompose} />
        )}
        {isInfo && <Info path={path} navigate={navigate} />}
      </main>

      <nav className="tabs" aria-label="주 메뉴">
        <Link to="/" navigate={navigate} aria-current={path === '/' ? 'page' : undefined}>
          <HomeIcon filled={path === '/'} />홈
        </Link>
        <Link to="/best" navigate={navigate} aria-current={path === '/best' ? 'page' : undefined}>
          <TrophyIcon filled={path === '/best'} />
          베스트
        </Link>
        <button type="button" onClick={openCompose}>
          <PlusIcon />
          글쓰기
        </button>
        <Link to="/about" navigate={navigate} aria-current={isInfo ? 'page' : undefined}>
          <InfoIcon filled={isInfo} />
          안내
        </Link>
      </nav>

      {openPost && (
        <Dialog title="오늘의 베스트" onClose={() => setOpenPost(null)}>
          <Post
            post={openPost}
            liked={likedIds.includes(openPost.id)}
            onLike={like}
            onReport={askReport}
          />
        </Dialog>
      )}
      {composing && (
        <Compose
          draft={draft}
          onDraft={setDraft}
          onClose={() => setComposing(false)}
          onPosted={handlePosted}
        />
      )}
      {reporting && (
        <Dialog title="이 글을 신고할까요?" onClose={() => setReporting(null)}>
          <div className="report">
            <p>욕설, 개인정보, 광고처럼 불쾌하거나 부적절한 글일 때 신고해 주세요. 신고는 취소할 수 없어요.</p>
            <button type="button" className="danger" onClick={confirmReport}>
              신고하기
            </button>
            <button type="button" className="text-button" onClick={() => setReporting(null)}>
              취소
            </button>
          </div>
        </Dialog>
      )}
      {toast && <Toast key={toast.key} message={toast.message} onDone={clearToast} />}
    </div>
  )
}
