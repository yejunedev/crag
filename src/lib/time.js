const MINUTE = 60_000
const HOUR = 60 * MINUTE
const DAY = 24 * HOUR
const KST_OFFSET = 9 * HOUR

// 접속 기기의 시간대와 무관하게 한국 시간 오늘 00:00을 구한다.
export function startOfTodayKST(now = Date.now()) {
  return new Date(Math.floor((now + KST_OFFSET) / DAY) * DAY - KST_OFFSET)
}

export function relativeTime(iso, now = Date.now()) {
  const diff = now - new Date(iso).getTime()
  if (diff < MINUTE) return '방금 전'
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}분 전`
  if (diff < DAY) return `${Math.floor(diff / HOUR)}시간 전`
  if (diff < 7 * DAY) return `${Math.floor(diff / DAY)}일 전`
  return new Date(iso).toLocaleDateString('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })
}
