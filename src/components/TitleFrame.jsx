import FootLinks from './FootLinks'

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
      <FootLinks navigate={navigate} ranking />
    </div>
  )
}
