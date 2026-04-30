import { useCallback, useEffect, useRef, useState } from 'react'

export function useCountdown(seconds: number, active: boolean, resetKey?: string | number): {
  secondsLeft: number
  reset: () => void
} {
  const [secondsLeft, setSecondsLeft] = useState(seconds)
  const keyRef = useRef(resetKey)

  const reset = useCallback(() => {
    setSecondsLeft(seconds)
  }, [seconds])

  useEffect(() => {
    if (keyRef.current !== resetKey) {
      keyRef.current = resetKey
      setSecondsLeft(seconds)
    }
  }, [resetKey, seconds])

  useEffect(() => {
    if (!active) return
    if (secondsLeft <= 0) return
    const timer = setTimeout(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000)
    return () => clearTimeout(timer)
  }, [active, secondsLeft])

  return { secondsLeft, reset }
}
