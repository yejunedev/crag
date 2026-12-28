// 조작감 튜닝 상수. 길이는 맵 단위(60 = 1m), 시간은 초 기준이다.
// 도구 길이·힘·마찰·중력을 바꾸면 못 오르는 구간이 생길 수 있으니 바꾼 뒤에는 끝까지 올라가 확인한다.

export const WORLD_WIDTH = 3200
export const UNITS_PER_METER = 60
export const START_X = 130

export const TUNING = {
  // --- 도구 길이 ---
  REACH_MIN: 34, // 몸 중심에서 고무까지 가장 짧은 거리
  REACH_MAX: 150, // 가장 긴 거리. 늘리면 쉬워진다
  HEAD_RADIUS: 9,

  // --- 힘 ---
  MAX_FORCE: 3.6, // 도구가 낼 수 있는 최대 힘(몸무게의 배수). 키우면 몸을 더 세게 튕긴다
  STIFFNESS: 15, // 도구가 커서를 따라가는 빠르기(1/초). 낮추면 둔하고 묵직해진다
  MAX_ANGULAR_SPEED: 13, // 도구가 도는 최대 속도(라디안/초)
  MAX_EXTEND_SPEED: 950, // 도구가 늘고 주는 최대 속도
  MAX_HEAD_SPEED: 1300, // 도구 끝의 최대 속도. 한 스텝 이동량이 HEAD_RADIUS보다 작아야 한다

  // --- 흡착 ---
  STICK_PRESS: 4, // 바위 쪽으로 이만큼 누르면 붙는다
  STICK_RELEASE: 24, // 바깥쪽으로 이만큼 당기면 떨어진다. 키우면 잘 안 떨어진다
  STICK_REST: 0.09, // 떨어진 뒤 다시 붙기까지의 시간(초)

  // --- 마찰 (0 = 미끄러움, 1 = 거침) ---
  HEAD_FRICTION: 1,
  HEAD_GRIP: 9, // 눌린 도구 끝이 바위를 붙잡는 힘
  SLIME_FRICTION: 0.45,
  ROCK_FRICTION: 0.9,
  ICE_FRICTION: 0.015, // 미끄러운 경사면. 도구도 걸리지 않는다

  // --- 끼임 풀기 ---
  STUCK_DISTANCE: 30, // 도구 끝이 커서에서 이만큼 뒤처지고
  STUCK_SECONDS: 0.7, // 바위에 막힌 채 이 시간이 지나면 몸통으로 돌아온다

  // --- 몸통 ---
  SLIME_RADIUS: 21,
  SLIME_MASS: 10,
  HEAD_MASS: 0.9,
  SLIME_BOUNCE: 0.12,
  UPRIGHT: 9, // 몸통이 바로 서려는 세기(1/초)
  GRAVITY: 1000,
  MAX_FALL_SPEED: 1200, // MAX_HEAD_SPEED보다 작아야 떨어질 때 도구가 뒤처지지 않는다

  // --- 계산 ---
  SUBSTEP: 1 / 240, // 초당 240번 계산한다. 늘리면 도구가 바위를 뚫기 쉬워진다

  // --- 조작과 화면 ---
  TOUCH_SENSITIVITY: 1.15, // 손가락이 움직인 거리 대비 도구가 움직이는 거리
  SHAKE: 7, // 화면 흔들림의 최대 크기. 0이면 끈다
}
