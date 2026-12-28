import Info from './components/Info'
import NotFound from './components/NotFound'
import PageShell from './components/PageShell'
import TitleFrame from './components/TitleFrame'
import { NOT_FOUND, PAGES } from './lib/pages'

// 자바스크립트가 실행되기 전이나 검색 로봇에게 보일 내용. 앱이 시작되면 같은 자리를 앱이 대신한다.
export default function StaticPage({ path }) {
  if (path === '/') {
    return (
      <TitleFrame className="title title-static">
        <p>{PAGES['/'].description}</p>
      </TitleFrame>
    )
  }
  return (
    <PageShell path={path}>
      {path === NOT_FOUND && <NotFound />}
      {(path === '/ranking' || path === '/account') && (
        <article className="info">
          <h1>{path === '/ranking' ? '랭킹' : '로그인'}</h1>
          <p>{PAGES[path].description}</p>
        </article>
      )}
      {!['/ranking', '/account', NOT_FOUND].includes(path) && <Info path={path} />}
    </PageShell>
  )
}
