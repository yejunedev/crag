import { categoryOf } from '../lib/categories'
import { HeartIcon } from './Icons'
import Notice from './Notice'

export default function Best({ best, onOpen, onRetry, onCompose }) {
  return (
    <section className="best">
      <h1>오늘의 베스트</h1>
      <p className="best-sub">한국 시간 0시부터, 좋아요 많은 순 10개</p>

      {best.status === 'loading' && <p className="loading" role="status">불러오는 중…</p>}
      {best.status === 'error' && (
        <Notice title="순위를 불러오지 못했어요" actionLabel="다시 시도" onAction={onRetry}>
          인터넷 연결을 확인하거나 잠시 후 다시 시도해 주세요.
        </Notice>
      )}
      {best.status === 'ready' && best.posts.length === 0 && (
        <Notice title="오늘은 아직 순위가 비어 있어요" actionLabel="자랑 올리기" onAction={onCompose}>
          지금 올리면 1위예요.
        </Notice>
      )}
      <ol className="ranking">
        {best.posts.map((post, index) => (
          <li key={post.id}>
            <button type="button" onClick={() => onOpen(post.id)}>
              <span className={`rank${index < 3 ? ' is-top' : ''}`}>{index + 1}</span>
              <span className="rank-text">
                <span className="rank-content">{post.content}</span>
                <span className="rank-meta">
                  {post.nickname} · {categoryOf(post.category).label}
                </span>
              </span>
              <span className="rank-likes">
                <HeartIcon filled />
                {post.likes_count.toLocaleString('ko-KR')}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  )
}
