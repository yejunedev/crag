import { categoryOf } from '../lib/categories'
import { shortNickname } from '../lib/nickname'
import { HeartIcon, PlusIcon } from './Icons'

export default function StoryBar({ best, onOpen, onCompose }) {
  if (best.status === 'loading') {
    return (
      <div className="stories" aria-hidden="true">
        {[0, 1, 2, 3, 4].map((i) => (
          <div key={i} className="story">
            <span className="story-ring is-empty" />
          </div>
        ))}
      </div>
    )
  }
  // 조회 실패 안내는 바로 아래 피드에서 한 번만 보여준다.
  if (best.status === 'error') return null

  return (
    <section aria-label="오늘의 베스트">
      <ul className="stories">
        {best.posts.length === 0 && (
          <li>
            <button type="button" className="story" onClick={onCompose}>
              <span className="story-ring is-empty">
                <PlusIcon />
              </span>
              <span className="story-name">첫 자랑</span>
            </button>
          </li>
        )}
        {best.posts.map((post, index) => (
          <li key={post.id}>
            <button
              type="button"
              className="story"
              onClick={() => onOpen(post.id)}
              aria-label={`오늘의 베스트 ${index + 1}위, ${post.nickname}, 좋아요 ${post.likes_count}개`}
            >
              <span className={`story-ring${index < 3 ? ' is-top' : ''}`}>
                <span className="story-face" style={{ background: categoryOf(post.category).point }}>
                  {shortNickname(post.nickname)[0]}
                </span>
                <span className="story-rank">{index + 1}</span>
              </span>
              <span className="story-name">{shortNickname(post.nickname)}</span>
              <span className="story-likes">
                <HeartIcon filled />
                {post.likes_count}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {best.posts.length === 0 && (
        <p className="stories-empty">오늘 올라온 자랑이 아직 없어요. 첫 번째로 남겨보세요.</p>
      )}
    </section>
  )
}
