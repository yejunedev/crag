import { useState } from 'react'
import { categoryOf } from '../lib/categories'
import { isOwnPhoto } from '../lib/images'
import { shortNickname } from '../lib/nickname'
import { relativeTime } from '../lib/time'
import Dialog from './Dialog'
import { HeartIcon, MoreIcon } from './Icons'

function sizeOf(content) {
  if (content.length <= 45) return 'is-short'
  return content.length <= 110 ? 'is-medium' : ''
}

export default function Post({ post, liked, onLike, onReport }) {
  const category = categoryOf(post.category)
  // 이미 누른 글이 화면에 다시 나타날 때는 애니메이션을 돌리지 않는다.
  const [popping, setPopping] = useState(false)
  const [zoomed, setZoomed] = useState(false)
  const [photoFailed, setPhotoFailed] = useState(false)
  const hasPhoto = isOwnPhoto(post.image_url) && !photoFailed
  const photoAlt = `${post.nickname}의 글에 첨부된 사진`

  return (
    <article className="post">
      <header className="post-head">
        <span className="avatar" style={{ background: category.point }} aria-hidden="true">
          {shortNickname(post.nickname)[0]}
        </span>
        <div className="post-meta">
          <strong>{post.nickname}</strong>
          <span>
            <span style={{ color: category.point }}>{category.label}</span>
            {' · '}
            <time dateTime={post.created_at}>{relativeTime(post.created_at)}</time>
          </span>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={() => onReport(post)}
          aria-label={`${post.nickname}의 글 신고`}
        >
          <MoreIcon />
        </button>
      </header>
      {hasPhoto && (
        <button
          type="button"
          className="post-photo"
          onClick={() => setZoomed(true)}
          aria-label={`${photoAlt} 크게 보기`}
        >
          <img
            src={post.image_url}
            alt={photoAlt}
            loading="lazy"
            onError={() => setPhotoFailed(true)}
          />
        </button>
      )}
      {hasPhoto ? (
        <p className="post-caption">{post.content}</p>
      ) : (
        <p className={`post-body ${sizeOf(post.content)}`} style={{ background: category.tint }}>
          {post.content}
        </p>
      )}
      <div className="post-actions">
        <button
          type="button"
          className={`like${liked ? ' is-liked' : ''}${popping ? ' is-popping' : ''}`}
          onClick={() => {
            if (!liked) setPopping(true)
            onLike(post)
          }}
          onAnimationEnd={() => setPopping(false)}
          aria-pressed={liked}
          aria-label={`좋아요 ${post.likes_count}개`}
        >
          <HeartIcon filled={liked} />
          <span>{post.likes_count.toLocaleString('ko-KR')}</span>
        </button>
      </div>
      {zoomed && (
        <Dialog title="사진" className="lightbox" onClose={() => setZoomed(false)}>
          <button
            type="button"
            className="lightbox-photo"
            onClick={() => setZoomed(false)}
            aria-label="사진 닫기"
          >
            <img src={post.image_url} alt={photoAlt} />
          </button>
        </Dialog>
      )}
    </article>
  )
}
