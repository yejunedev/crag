import { useEffect, useState } from 'react'
import { formatTime } from '../lib/format'
import { usePlayer } from '../lib/player'
import { fetchRanking, syncRecords } from '../lib/records'
import Link from './Link'

const TABS = [
  {
    id: 'fastest',
    label: '최단 클리어',
    value: formatTime,
    empty: '아직 별에 닿은 사람이 없어요. 첫 번째가 되어보세요.',
    unranked: '별의 제단까지 오르면 순위가 생겨요.',
  },
  {
    id: 'highest',
    label: '최고 높이',
    value: (meters) => `${meters}m`,
    empty: '아직 기록이 없어요. 조금만 올라가도 1등이에요.',
    unranked: '한 번 오르면 순위가 생겨요.',
  },
]

const dateOf = (time) =>
  new Date(time).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric' })

export default function Ranking({ navigate, onRestart }) {
  const { ready, user, nickname } = usePlayer()
  const [tabId, setTabId] = useState('fastest')
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ key: '', status: 'loading', rows: [] })
  const tab = TABS.find(({ id }) => id === tabId)
  const key = `${tabId}-${attempt}-${nickname}`
  const { status, rows } = result.key === key ? result : { status: 'loading', rows: [] }
  const mine = rows.find((row) => row.is_me)

  useEffect(() => {
    if (!ready) return
    let stale = false
    const load = async () => {
      // 내 기록이 바로 보이도록 못 올린 기록을 먼저 올린다. 실패해도 랭킹은 보여준다.
      await syncRecords().catch(() => {})
      try {
        const loaded = await fetchRanking(tabId)
        if (!stale) setResult({ key, status: 'ready', rows: loaded })
      } catch {
        if (!stale) setResult({ key, status: 'error', rows: [] })
      }
    }
    load()
    return () => {
      stale = true
    }
  }, [ready, tabId, key])

  return (
    <div className="ranking">
      <h1>랭킹</h1>
      <div className="rank-tabs" role="group" aria-label="랭킹 종류">
        {TABS.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={id === tabId} onClick={() => setTabId(id)}>
            {label}
          </button>
        ))}
      </div>

      {status === 'ready' && (
        <div className="rank-mine">
          <p>
            {nickname}
            <strong>{mine ? `${mine.place}위 · ${tab.value(mine.value)}` : tab.unranked}</strong>
          </p>
          {!user && (
            <Link to="/account" navigate={navigate} className="text-button">
              로그인하고 이름 정하기
            </Link>
          )}
        </div>
      )}

      {status === 'loading' && <p className="rank-note" role="status">불러오는 중…</p>}
      {status === 'error' && (
        <div className="rank-note">
          <p>랭킹을 불러오지 못했어요.</p>
          <button type="button" className="text-button" onClick={() => setAttempt(attempt + 1)}>
            다시 시도
          </button>
        </div>
      )}
      {status === 'ready' && rows.length === 0 && <p className="rank-note">{tab.empty}</p>}
      <ol className="rank-list">
        {rows.map((row) => (
          <li key={row.place} className={row.is_me ? 'is-me' : undefined}>
            <span className="rank-number">{row.place}</span>
            <span className="rank-name">
              {row.nickname}
              {!row.member && <small>게스트</small>}
            </span>
            <time dateTime={row.achieved_at}>{dateOf(row.achieved_at)}</time>
            <span className="rank-value">{tab.value(row.value)}</span>
          </li>
        ))}
      </ol>

      <button type="button" className="primary" onClick={onRestart}>
        처음부터 다시 오르기
      </button>
    </div>
  )
}
