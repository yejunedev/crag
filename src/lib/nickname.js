const ADJECTIVES = [
  '수줍은', '뿌듯한', '부지런한', '느긋한', '씩씩한', '다정한', '조용한', '용감한',
  '엉뚱한', '성실한', '반짝이는', '졸린', '당당한', '꼼꼼한', '유쾌한', '포근한',
  '은근한', '산뜻한', '든든한', '명랑한',
]
const NOUNS = [
  '수달', '고슴도치', '다람쥐', '펭귄', '너구리', '참새', '고래', '코알라',
  '토끼', '거북이', '올빼미', '판다', '해달', '강아지', '고양이', '사슴',
  '두더지', '햄스터', '오리', '알파카',
]

const pick = (list) => list[Math.floor(Math.random() * list.length)]

export const createNickname = () => `${pick(ADJECTIVES)} ${pick(NOUNS)}`

// '수줍은 수달' → '수달'
export const shortNickname = (nickname) => nickname?.trim().split(/\s+/).at(-1) || '익명'
