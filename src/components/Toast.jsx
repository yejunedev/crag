import { useEffect, useRef } from 'react'

// popover로 띄워 열린 모달보다 위에 보이게 한다. 미지원 브라우저에서는 일반 요소로 보인다.
export default function Toast({ message, onDone }) {
  const ref = useRef(null)

  useEffect(() => {
    ref.current.showPopover?.()
    const timer = setTimeout(onDone, 2600)
    return () => clearTimeout(timer)
  }, [onDone])

  return (
    <div ref={ref} popover="manual" className="toast" role="status">
      {message}
    </div>
  )
}
