'use client'

import { useId } from 'react'
import type { InputHTMLAttributes, ReactNode, TextareaHTMLAttributes } from 'react'

import { cn } from '@/lib/utils'

const INPUT_BASE =
  'h-14 w-full rounded-2xl border bg-input px-4 text-[15px] text-foreground placeholder:text-muted-foreground/60 transition-colors focus:outline-none focus:ring-2 disabled:opacity-50'

interface TextFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'className'> {
  label?: string
  error?: string | null
  hint?: string
  icon?: ReactNode
  trailing?: ReactNode
  className?: string
  containerClassName?: string
}

export function TextField({
  label,
  error,
  hint,
  icon,
  trailing,
  className,
  containerClassName,
  id,
  ...props
}: TextFieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  return (
    <div className={cn('space-y-2', containerClassName)}>
      {label ? (
        <label htmlFor={fieldId} className="block text-[13px] font-medium text-muted-foreground">
          {label}
        </label>
      ) : null}
      <div className="relative">
        {icon ? (
          <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground/80">
            {icon}
          </span>
        ) : null}
        <input
          id={fieldId}
          aria-invalid={Boolean(error)}
          className={cn(
            INPUT_BASE,
            error ? 'border-destructive/50 focus:border-destructive focus:ring-destructive/20' : 'border-white/[0.07] focus:border-brand/50 focus:ring-brand/20',
            icon && 'pl-12',
            trailing && 'pr-14',
            className,
          )}
          {...props}
        />
        {trailing ? <div className="absolute right-2 top-1/2 -translate-y-1/2">{trailing}</div> : null}
      </div>
      {error ? (
        <p className="text-xs font-medium text-destructive">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted-foreground/80">{hint}</p>
      ) : null}
    </div>
  )
}

interface TextAreaFieldProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'className'> {
  label?: string
  error?: string | null
  className?: string
}

export function TextAreaField({ label, error, className, id, ...props }: TextAreaFieldProps) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  return (
    <div className="space-y-2">
      {label ? (
        <label htmlFor={fieldId} className="block text-[13px] font-medium text-muted-foreground">
          {label}
        </label>
      ) : null}
      <textarea
        id={fieldId}
        aria-invalid={Boolean(error)}
        className={cn(
          'w-full resize-none rounded-2xl border border-white/[0.07] bg-input px-4 py-3.5 text-[15px] text-foreground placeholder:text-muted-foreground/60 transition-colors focus:border-brand/50 focus:outline-none focus:ring-2 focus:ring-brand/20',
          error && 'border-destructive/50',
          className,
        )}
        {...props}
      />
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  )
}

interface SelectFieldProps {
  label?: string
  error?: string | null
  value: string
  onChange: (value: string) => void
  options: Array<{ value: string; label: string }>
  placeholder?: string
  disabled?: boolean
}

export function SelectField({ label, error, value, onChange, options, placeholder, disabled }: SelectFieldProps) {
  const generatedId = useId()
  return (
    <div className="space-y-2">
      {label ? (
        <label htmlFor={generatedId} className="block text-[13px] font-medium text-muted-foreground">
          {label}
        </label>
      ) : null}
      <div className="relative">
        <select
          id={generatedId}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          className={cn(
            'h-14 w-full appearance-none rounded-2xl border border-white/[0.07] bg-input px-4 pr-11 text-[15px] text-foreground transition-colors focus:border-brand/50 focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:opacity-50',
            error && 'border-destructive/50',
            !value && 'text-muted-foreground/60',
          )}
        >
          <option value="">{placeholder ?? 'Selecciona una opción'}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value} className="bg-popover text-foreground">
              {option.label}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden
        >
          <path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      {error ? <p className="text-xs font-medium text-destructive">{error}</p> : null}
    </div>
  )
}
