import { useState } from 'react'

// 보내는 동안 두 번 눌리지 않게 막고 실패한 까닭을 보여준다.
export function useSubmit(action) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async (event) => {
    event?.preventDefault()
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (reason) {
      setError(reason.message)
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, submit }
}
