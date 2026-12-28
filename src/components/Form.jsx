import { useState } from 'react'
import { NICKNAME_RULE, saveNickname } from '../lib/auth'
import { useSubmit } from '../lib/useSubmit'

const NICKNAME_HINT = '한글, 영문, 숫자 2~10자. 랭킹에 공개돼요.'

export function Field({ label, hint, ...input }) {
  return (
    <label className="field">
      {label}
      <input required {...input} />
      {hint && <small>{hint}</small>}
    </label>
  )
}

export const ErrorText = ({ children }) => children && <p className="form-error" role="alert">{children}</p>

export function NicknameForm({ current, notify }) {
  const [nickname, setNickname] = useState(current ?? '')
  const { busy, error, submit } = useSubmit(async () => {
    if (!NICKNAME_RULE.test(nickname)) throw new Error(`이름을 다시 확인해 주세요. ${NICKNAME_HINT}`)
    await saveNickname(nickname)
    notify('이름을 저장했어요.')
  })
  return (
    <form onSubmit={submit}>
      <Field
        label="이름"
        hint={NICKNAME_HINT}
        value={nickname}
        onChange={(event) => setNickname(event.target.value)}
        maxLength={10}
        autoComplete="nickname"
      />
      <ErrorText>{error}</ErrorText>
      <button type="submit" className="primary" disabled={busy || nickname === current}>
        {busy ? '저장하는 중…' : '이름 저장'}
      </button>
    </form>
  )
}
