import Link from './Link'

// 첫 화면의 로고와 아래쪽 링크
export default function TitleFrame({ navigate, className = 'title', children }) {
  return (
    <div className={className}>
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
      <main>{children}</main>
      <footer className="page-foot">
        <Link to="/ranking" navigate={navigate}>랭킹</Link>
        <Link to="/about" navigate={navigate}>소개</Link>
        <Link to="/faq" navigate={navigate}>이용 가이드</Link>
        <Link to="/privacy" navigate={navigate}>개인정보처리방침</Link>
      </footer>
    </div>
  )
}
