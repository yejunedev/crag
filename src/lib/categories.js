// value는 DB에 저장되는 값이므로 바꾸면 기존 글의 필터가 어긋난다.
export const CATEGORIES = [
  { value: '공부/코딩', label: '공부·코딩', point: '#3f74c9', tint: '#eff4fb' },
  { value: '운동', label: '운동', point: '#2f8a57', tint: '#eef7f0' },
  { value: '소비', label: '소비', point: '#b8730f', tint: '#fcf4e6' },
  { value: '인간관계', label: '인간관계', point: '#c7476f', tint: '#fcf0f3' },
  { value: '일상', label: '일상', point: '#7560bd', tint: '#f4f2fa' },
]

const FALLBACK = { label: '기타', point: '#6b6b6b', tint: '#f6f6f6' }

export function categoryOf(value) {
  return CATEGORIES.find((c) => c.value === value) ?? { ...FALLBACK, label: value || FALLBACK.label }
}
