import { useEffect, useRef, useState } from 'react'
import { CATEGORIES } from '../lib/categories'
import { hasBannedWord } from '../lib/filter'
import { ACCEPT, checkPhoto, compressPhoto, uploadPhoto } from '../lib/images'
import { createNickname } from '../lib/nickname'
import { createPost } from '../lib/posts'
import { cooldownLeft, markPosted } from '../lib/storage'
import Dialog from './Dialog'
import { CloseIcon, PhotoIcon } from './Icons'

const MAX_LENGTH = 200

export default function Compose({ draft, onDraft, onClose, onPosted }) {
  const [nickname, setNickname] = useState(createNickname)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const fileInput = useRef(null)
  // 글 등록만 실패했을 때 같은 사진을 다시 올리지 않도록 기억한다.
  const uploaded = useRef(null)
  // sending은 다음 렌더링에야 반영되므로 연속 클릭은 ref로 즉시 막는다.
  const busy = useRef(false)
  const [waitMs, setWaitMs] = useState(cooldownLeft)

  const waiting = waitMs > 0
  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => setWaitMs(cooldownLeft()), 500)
    return () => clearInterval(timer)
  }, [waiting])

  const update = (patch) => {
    setError('')
    onDraft((prev) => ({ ...prev, ...patch }))
  }

  const removePhoto = () => {
    if (draft.photo) URL.revokeObjectURL(draft.photo.preview)
    update({ photo: null })
  }

  const pickPhoto = async (event) => {
    const file = event.target.files[0]
    // 같은 파일을 다시 골라도 change 이벤트가 나도록 비운다.
    event.target.value = ''
    if (!file) return
    const problem = checkPhoto(file)
    if (problem) return setError(problem)

    setError('')
    setPreparing(true)
    try {
      const blob = await compressPhoto(file)
      update({ photo: { blob, preview: URL.createObjectURL(blob) } })
    } catch {
      setError('사진을 읽지 못했어요. 다른 사진을 골라주세요.')
    } finally {
      setPreparing(false)
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    if (busy.current || preparing) return
    const content = draft.content.trim().replace(/\n{3,}/g, '\n\n')
    if (!content) return setError('자랑할 내용을 적어주세요.')
    if (content.length > MAX_LENGTH) return setError(`${MAX_LENGTH}자 이내로 적어주세요.`)
    if (!draft.category) return setError('카테고리를 골라주세요.')
    if (hasBannedWord(content)) return setError('사용할 수 없는 표현이 있어요. 문장을 고쳐주세요.')
    // 다른 탭에서 방금 올렸을 수도 있어 제출 시점에 다시 확인한다.
    const left = cooldownLeft()
    if (left > 0) return setWaitMs(left)

    busy.current = true
    setSending(true)
    const { photo } = draft
    if (photo && uploaded.current?.blob !== photo.blob) {
      try {
        uploaded.current = { blob: photo.blob, url: await uploadPhoto(photo.blob) }
      } catch {
        setError('사진을 올리지 못했어요. 다시 시도하거나 사진을 빼고 올려주세요.')
        busy.current = false
        setSending(false)
        return
      }
    }
    try {
      await createPost({
        content,
        category: draft.category,
        nickname,
        imageUrl: photo ? uploaded.current.url : null,
      })
      markPosted()
      if (photo) URL.revokeObjectURL(photo.preview)
      onPosted()
    } catch {
      setError('올리지 못했어요. 잠시 후 다시 시도해 주세요.')
      busy.current = false
      setSending(false)
    }
  }

  return (
    <Dialog title="자랑 올리기" onClose={onClose} locked={sending}>
      <form className="compose" onSubmit={submit}>
        <div className="compose-name">
          <strong>{nickname}</strong>
          <button type="button" className="text-button" onClick={() => setNickname(createNickname())}>
            다른 이름
          </button>
        </div>
        <textarea
          rows={5}
          maxLength={MAX_LENGTH}
          value={draft.content}
          onChange={(event) => update({ content: event.target.value })}
          placeholder="오늘 스스로 조금 뿌듯했던 일은?"
          aria-label="자랑 내용"
        />
        <p className="compose-count">
          {draft.content.length}/{MAX_LENGTH}
        </p>
        <div className="compose-photo">
          <input
            ref={fileInput}
            type="file"
            accept={ACCEPT}
            onChange={pickPhoto}
            hidden
          />
          {draft.photo ? (
            <div className="photo-preview">
              <img src={draft.photo.preview} alt="첨부한 사진 미리보기" />
              <button type="button" onClick={removePhoto} disabled={sending} aria-label="사진 삭제">
                <CloseIcon />
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="photo-add"
              onClick={() => fileInput.current.click()}
              disabled={sending || preparing}
            >
              <PhotoIcon />
              {preparing ? '사진 준비 중…' : '사진 추가'}
            </button>
          )}
        </div>
        <fieldset>
          <legend>카테고리</legend>
          <div className="compose-categories">
            {CATEGORIES.map(({ value, label }) => (
              <label key={value} className="chip">
                <input
                  type="radio"
                  name="category"
                  value={value}
                  checked={draft.category === value}
                  onChange={() => update({ category: value })}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="compose-error" role="alert">{error}</p>
        <button type="submit" className="primary" disabled={sending || preparing || waiting}>
          {sending && <span className="spinner" aria-hidden="true" />}
          {sending ? '올리는 중…' : waiting ? `${Math.ceil(waitMs / 1000)}초 뒤에 올릴 수 있어요` : '올리기'}
        </button>
      </form>
    </Dialog>
  )
}
