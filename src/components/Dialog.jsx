import { useEffect, useRef } from 'react'
import { CloseIcon } from './Icons'

export default function Dialog({ title, onClose, className = '', locked = false, children }) {
  const ref = useRef(null)

  const close = () => {
    if (!locked) onClose()
  }

  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    // showModal은 첫 버튼에 포커스를 주므로 입력창이 있으면 그쪽으로 옮긴다.
    dialog.querySelector('textarea')?.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`dialog ${className}`}
      aria-label={title}
      onCancel={(event) => {
        // 파일 선택 창을 취소해도 cancel 이벤트가 여기까지 올라온다.
        if (event.target !== ref.current) return
        event.preventDefault()
        close()
      }}
      onClose={() => {
        if (!ref.current || ref.current.open) return
        // Esc를 연달아 누르면 브라우저가 강제로 닫으므로, 잠긴 동안에는 다시 연다.
        if (locked) ref.current.showModal()
        else onClose()
      }}
      onClick={(event) => {
        if (event.target === ref.current) close()
      }}
    >
      <div className="dialog-inner">
        <header className="dialog-head">
          <h2>{title}</h2>
          <button type="button" className="icon-button" onClick={close} disabled={locked} aria-label="닫기">
            <CloseIcon />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
