import { useAuth } from './auth'
import { loadNickname } from './storage'

// 로그인했으면 계정 이름, 아니면 이 브라우저의 게스트 이름
export function usePlayer() {
  const { ready, user, guest } = useAuth()
  // 로그인했거나 게스트로 시작했으면 게임에 들어갈 수 있다.
  const canPlay = guest || Boolean(user?.nickname)
  return { ready, user, canPlay, nickname: user?.nickname ?? loadNickname() }
}
