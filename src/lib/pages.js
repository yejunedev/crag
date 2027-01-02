// 주소마다 브라우저 제목과 검색 결과에 나오는 설명. scripts/prerender.js도 함께 쓴다.
export const NOT_FOUND = '/404'

export const PAGES = {
  '/': {
    title: 'CRAG - 항아리 스타일 2D 물리 등반 웹게임',
    description:
      '뚫어뻥 하나로 100m 산을 오르는 체크포인트 없는 무료 웹게임 CRAG. 설치 없이 바로 하는 간단한 게임이고, 익숙해지면 몇 분 만에 빨리 끝나는 게임이에요.',
  },
  '/ranking': {
    title: '랭킹 - CRAG',
    description: 'CRAG에서 가장 빨리 별에 닿은 100명과 가장 높이 오른 100명의 기록을 볼 수 있어요.',
  },
  '/account': {
    title: '내 계정 - CRAG',
    description: '아이디로 로그인하면 랭킹 이름을 정하고 다른 기기에서도 최고 기록을 이어 갈 수 있어요.',
  },
  '/about': {
    title: '게임 소개와 FAQ - 항아리 스타일 등반 웹게임 CRAG',
    description: 'CRAG는 슬라임이 뚫어뻥을 붙이고 당기며 100m 산을 오르는 항아리 스타일 2D 물리 등반 웹게임이에요. 자주 묻는 질문도 모았어요.',
  },
  '/faq': {
    title: '자주 묻는 질문 - CRAG',
    description: '조작 방법, 장치 사용법, 랭킹과 계정까지 CRAG를 하면서 자주 묻는 질문을 모았어요.',
  },
  '/guide': {
    title: '조작 가이드와 등반 공략 - 2D 물리 등반 웹게임 CRAG',
    description: '체크포인트 없는 무료 웹게임 CRAG의 PC와 모바일 조작법, 초보자 팁, 여섯 단계를 넘는 요령을 정리했어요.',
  },
  '/changelog': {
    title: '업데이트 노트 - CRAG',
    description: 'CRAG v1.0에 담긴 물리 엔진, 코스, 랭킹, 효과음 등 업데이트 내역을 볼 수 있어요.',
  },
  '/privacy': {
    title: '개인정보처리방침 - CRAG',
    description: 'CRAG가 어떤 정보를 받아 어디에 쓰고 언제 지우는지 안내합니다.',
  },
  [NOT_FOUND]: {
    title: '페이지를 찾을 수 없어요 - CRAG',
    description: '찾으시는 페이지가 없어요.',
  },
}
