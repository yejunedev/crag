import Link from './Link'

// 안내 페이지로 가는 작은 링크
export default function FootLinks({ navigate, ranking = false }) {
  return (
    <footer className="page-foot">
      {ranking && <Link to="/ranking" navigate={navigate}>랭킹</Link>}
      <Link to="/about" navigate={navigate}>소개</Link>
      <Link to="/guide" navigate={navigate}>가이드</Link>
      <Link to="/changelog" navigate={navigate}>업데이트</Link>
      <Link to="/privacy" navigate={navigate}>개인정보처리방침</Link>
    </footer>
  )
}
