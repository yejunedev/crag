import Info from './components/Info'
import NotFound from './components/NotFound'
import PageShell from './components/PageShell'
import TitleFrame from './components/TitleFrame'
import { NOT_FOUND, PAGES } from './lib/pages'

// 자바스크립트가 실행되기 전이나 검색 로봇에게 보일 내용. 앱이 시작되면 같은 자리를 앱이 대신한다.
export default function StaticPage({ path }) {
  // 로그인하지 않으면 계정 주소에서도 첫 화면이 나온다.
  if (path === '/' || path === '/account') {
    return (
      <TitleFrame className="title title-static">
        <p className="static-note">{PAGES[path].description}</p>
      </TitleFrame>
    )
  }
  return (
    <PageShell path={path}>
      {path === NOT_FOUND && <NotFound />}
      {path === '/ranking' && (
        <div className="ranking">
          <h1>랭킹</h1>
          <p className="static-note">{PAGES[path].description}</p>
        </div>
      )}
      {!['/ranking', NOT_FOUND].includes(path) && <Info path={path} />}
    </PageShell>
  )
}
