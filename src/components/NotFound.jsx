import Link from './Link'

export default function NotFound({ navigate }) {
  return (
    <article className="info">
      <h1>페이지를 찾을 수 없어요</h1>
      <p>주소가 바뀌었거나 잘못 입력됐어요. 슬라임은 아직 산 아래에서 기다리고 있어요.</p>
      <p>
        <Link to="/" navigate={navigate} className="text-button not-found-link">
          게임 하러 가기
        </Link>
      </p>
    </article>
  )
}
