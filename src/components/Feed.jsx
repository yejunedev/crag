import { CATEGORIES } from '../lib/categories'
import Notice from './Notice'
import Post from './Post'

export default function Feed({
  feed, category, onCategory, likedIds, onLike, onReport, onRetry, onMore, onCompose,
}) {
  return (
    <>
      <div className="chips" role="group" aria-label="카테고리 필터">
        {[{ value: null, label: '전체' }, ...CATEGORIES].map(({ value, label }) => (
          <button
            key={label}
            type="button"
            className="chip"
            aria-pressed={category === value}
            onClick={() => onCategory(value)}
          >
            {label}
          </button>
        ))}
      </div>

      {feed.status === 'loading' && <p className="loading" role="status">불러오는 중…</p>}
      {feed.status === 'error' && (
        <Notice title="글을 불러오지 못했어요" actionLabel="다시 시도" onAction={onRetry}>
          인터넷 연결을 확인하거나 잠시 후 다시 시도해 주세요.
        </Notice>
      )}
      {feed.status === 'ready' && feed.posts.length === 0 && (
        <Notice title="아직 올라온 자랑이 없어요" actionLabel="자랑 올리기" onAction={onCompose}>
          아주 작은 일이어도 괜찮아요.
        </Notice>
      )}
      {feed.posts.map((post) => (
        <Post
          key={post.id}
          post={post}
          liked={likedIds.includes(post.id)}
          onLike={onLike}
          onReport={onReport}
        />
      ))}
      {feed.hasMore && (
        <button type="button" className="more" onClick={onMore} disabled={feed.loadingMore}>
          {feed.loadingMore ? '불러오는 중…' : '더 보기'}
        </button>
      )}
    </>
  )
}
