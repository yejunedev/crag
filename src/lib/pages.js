// 주소마다 브라우저 제목과 검색 결과에 나오는 설명. scripts/prerender.js도 함께 쓴다.
export const NOT_FOUND = '/404'

export const PAGES = {
  '/': {
    title: 'CRAG - 뚫어뻥으로 오르는 슬라임 등반 게임',
    description:
      '슬라임이 되어 뚫어뻥 하나로 100m 산을 올라 별에 닿아 보세요. 설치와 회원가입 없이 휴대폰과 컴퓨터에서 바로 하는 물리 등반 게임.',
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
    title: '게임 소개 - CRAG',
    description: 'CRAG는 슬라임이 뚫어뻥을 바위에 붙이고 당기며 100m 산을 오르는 무료 웹 게임이에요.',
  },
  '/faq': {
    title: '이용 가이드 - CRAG',
    description: '조작 방법, 장치 사용법, 랭킹과 계정까지 CRAG를 하면서 자주 묻는 질문을 모았어요.',
  },
  '/guide': {
    title: '단계별 공략 - CRAG',
    description: '새벽 산책길부터 별의 제단까지, CRAG 여섯 단계에 나오는 장치와 넘는 요령을 정리했어요.',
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
