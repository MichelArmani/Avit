'use client'

import { useEffect, useRef } from 'react'

import { cn } from '@/lib/utils'

export function OtpInput({
  value,
  onChange,
  onComplete,
  disabled = false,
  error = false,
  length = 6,
}: {
  value: string[]
  onChange: (value: string[]) => void
  onComplete?: (code: string) => void
  disabled?: boolean
  error?: boolean
  length?: number
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const completedRef = useRef('')

  useEffect(() => {
    refs.current[0]?.focus()
  }, [])

  useEffect(() => {
    const joined = value.join('')
    if (joined.length === length && !joined.includes('') && completedRef.current !== joined) {
      completedRef.current = joined
      onComplete?.(joined)
    }
    if (joined.length < length) completedRef.current = ''
  }, [value, length, onComplete])

  const commit = (digits: string[], focusIndex: number) => {
    const next = digits.slice(0, length)
    while (next.length < length) next.push('')
    onChange(next)
    const target = refs.current[Math.min(Math.max(focusIndex, 0), length - 1)]
    target?.focus()
    target?.select()
  }

  const handleChange = (index: number, raw: string) => {
    const digits = raw.replace(/\D/g, '')
    if (!digits) {
      const next = [...value]
      next[index] = ''
      commit(next, index)
      return
    }
    if (digits.length > 1) {
      const next = [...value]
      digits.split('').forEach((digit, offset) => {
        if (index + offset < length) next[index + offset] = digit
      })
      commit(next, index + digits.length)
      return
    }
    const next = [...value]
    next[index] = digits
    commit(next, index + 1)
  }

  const handleKeyDown = (index: number, event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Backspace' && !value[index] && index > 0) {
      event.preventDefault()
      const next = [...value]
      next[index - 1] = ''
      onChange(next)
      refs.current[index - 1]?.focus()
      return
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault()
      refs.current[index - 1]?.focus()
    }
    if (event.key === 'ArrowRight' && index < length - 1) {
      event.preventDefault()
      refs.current[index + 1]?.focus()
    }
  }

  return (
    <div
      className="grid grid-cols-6 gap-2"
      onPaste={(event) => {
        event.preventDefault()
        const digits = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
        if (!digits) return
        const next = digits.split('')
        while (next.length < length) next.push('')
        commit(next, digits.length)
      }}
    >
      {Array.from({ length }).map((_, index) => (
        <input
          key={index}
          ref={(element) => {
            refs.current[index] = element
          }}
          value={value[index] ?? ''}
          onChange={(event) => handleChange(index, event.target.value)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          onFocus={(event) => event.currentTarget.select()}
          inputMode="numeric"
          pattern="[0-9]*"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          aria-label={`Dígito ${index + 1} de ${length}`}
          aria-invalid={error}
          className={cn(
            'h-14 w-full rounded-2xl border bg-input text-center text-[22px] font-semibold text-foreground outline-none transition-all',
            'focus:border-brand/60 focus:ring-2 focus:ring-brand/25',
            error ? 'border-destructive/60' : 'border-white/[0.08]',
            disabled && 'opacity-50',
          )}
        />
      ))}
    </div>
  )
}
