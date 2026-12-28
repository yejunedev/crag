import Link from './Link'

// 게임 밖 페이지의 머리글과 바닥글
export default function PageShell({ path, user, navigate, children }) {
  const current = (to) => (path === to ? 'page' : undefined)
  return (
    <div className="page">
      <header className="page-top">
        <Link to="/" navigate={navigate} className="logo">
          CRAG
        </Link>
        <nav aria-label="메뉴">
          <Link to="/ranking" navigate={navigate} aria-current={current('/ranking')}>
            랭킹
          </Link>
          <Link to="/account" navigate={navigate} aria-current={current('/account')}>
            {user ? '내 계정' : '로그인'}
          </Link>
          <Link to="/" navigate={navigate}>
            게임으로
          </Link>
        </nav>
      </header>
      <main>{children}</main>
      {(path === '/ranking' || path === '/account') && (
        <footer className="page-foot">
          <Link to="/about" navigate={navigate}>소개</Link>
          <Link to="/faq" navigate={navigate}>이용 가이드</Link>
          <Link to="/guide" navigate={navigate}>공략</Link>
          <Link to="/privacy" navigate={navigate}>개인정보처리방침</Link>
        </footer>
      )}
    </div>
  )
}
