import { useState } from 'react'
import { deleteAccount, signOut } from '../lib/auth'
import { loadRecord } from '../lib/storage'
import { useSubmit } from '../lib/useSubmit'
import Dialog from './Dialog'
import { ErrorText, NicknameForm } from './Form'

function DeleteDialog({ onClose, notify }) {
  const { busy, error, submit } = useSubmit(async () => {
    await deleteAccount()
    notify('계정을 삭제했어요.')
  })
  return (
    <Dialog title="계정을 삭제할까요?" onClose={onClose}>
      <div className="delete-body">
        <p>아이디, 이름, 이 계정의 랭킹 기록이 모두 지워지고 되돌릴 수 없어요.</p>
        <ErrorText>{error}</ErrorText>
        <button type="button" className="primary danger" onClick={submit} disabled={busy}>
          {busy ? '삭제하는 중…' : '삭제하기'}
        </button>
        <button type="button" className="text-button" onClick={onClose}>
          그만두기
        </button>
      </div>
    </Dialog>
  )
}

export default function Account({ user, notify }) {
  const [deleting, setDeleting] = useState(false)
  const { busy, error, submit } = useSubmit(async () => {
    await signOut()
    notify('로그아웃했어요.')
  })
  return (
    <div className="account">
      <h1>{user.nickname ?? '이름을 정해 주세요'}</h1>
      <p className="account-lead">
        아이디 {user.loginId}
        {user.nickname && <> · 최고 {loadRecord().best}m</>}
      </p>
      <NicknameForm key={user.nickname} current={user.nickname} notify={notify} />
      <ErrorText>{error}</ErrorText>
      <div className="account-actions">
        <button type="button" className="text-button" onClick={submit} disabled={busy}>
          로그아웃
        </button>
        <button type="button" className="text-button" onClick={() => setDeleting(true)}>
          계정 삭제
        </button>
      </div>
      {deleting && <DeleteDialog onClose={() => setDeleting(false)} notify={notify} />}
    </div>
  )
}
