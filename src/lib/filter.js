const BANNED = [
  /(^|\D)시발(?!점|역|차)/, /씨발|씨팔|시팔|ㅅㅂ|ㅆㅂ/, /병신|ㅂㅅ/, /개새끼|이새끼|저새끼|씹새/,
  /좆|존나|지랄/, /미친(놈|년)/, /니애미|느금마|엠창/, /창녀|강간|섹스|야동|조건만남/,
  /카지노|바카라|토토사이트|먹튀/, /fuck|shit|bitch/i,
]

// '시.발', '시1발'처럼 글자 사이에 끼운 기호·숫자만 지운다.
// 공백은 지우지 않는다. 지우면 '다시 발표' 같은 정상 문장이 걸린다.
const normalize = (text) =>
  text.normalize('NFC').replace(/([\p{L}])[^\p{L}\s]+(?=\p{L})/gu, '$1')

export const hasBannedWord = (text) => {
  const normalized = normalize(text)
  return BANNED.some((pattern) => pattern.test(text) || pattern.test(normalized))
}
