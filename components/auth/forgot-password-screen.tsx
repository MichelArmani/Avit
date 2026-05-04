'use client'

import { Eye, EyeOff, KeyRound, Lock, Mail, Phone } from 'lucide-react'
import { useCallback, useRef, useState } from 'react'
import { toast } from 'sonner'

import { AuthShell, FormError, FormNotice } from '@/components/auth/auth-shell'
import { OtpInput } from '@/components/auth/otp-input'
import { ActionButton } from '@/components/ui-kit/button'
import { TextField } from '@/components/ui-kit/field'
import { appConfig, emailLoginEnabled, showVerificationCode } from '@/config/app.config'
import { useCountdown } from '@/hooks/use-countdown'
import { authApi } from '@/lib/api'
import { isEmail, isPhone, normalizePhone, normalizePhoneInput } from '@/lib/format'

export function ForgotPasswordScreen({
  onBack,
  onDone,
  initialIdentifier = '',
}: {
  onBack: () => void
  onDone: () => void
  initialIdentifier?: string
}) {
  const emailMode = emailLoginEnabled
  const [step, setStep] = useState<'identifier' | 'reset'>('identifier')
  const [identifier, setIdentifier] = useState(initialIdentifier)
  const [code, setCode] = useState<string[]>(['', '', '', '', '', ''])
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [resendKey, setResendKey] = useState(0)
  const [devCode, setDevCode] = useState<string | null>(null)
  const { secondsLeft } = useCountdown(60, step === 'reset', resendKey)
  const busyRef = useRef(false)
  const showDevCode =
    showVerificationCode &&
    (emailMode ? appConfig.auth.showEmailVerificationCode : appConfig.auth.showSmsCodeVerificationInLoginScreen)

  const requestCode = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    if (emailMode ? !isEmail(identifier) : !isPhone(identifier)) {
      setError(emailMode ? 'Ingresa un correo electrónico válido.' : 'Ingresa un número de teléfono válido.')
      return
    }
    setLoading(true)
    const result = await authApi.requestPasswordReset(emailMode ? identifier.trim().toLowerCase() : normalizePhone(identifier))
    setLoading(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setDevCode(result.data?.dev_code ?? null)
    setStep('reset')
    toast.success(emailMode ? 'Si el correo existe, enviamos un código' : 'Si el número existe, enviamos un código')
  }

  const resend = async () => {
    if (secondsLeft > 0) return
    const result = await authApi.requestPasswordReset(emailMode ? identifier.trim().toLowerCase() : normalizePhone(identifier))
    if (!result.ok) {
      setError(result.error)
      return
    }
    setDevCode(result.data?.dev_code ?? null)
    setResendKey((key) => key + 1)
    toast.success('Código reenviado')
  }

  const reset = useCallback(async () => {
    if (busyRef.current) return
    const digits = code.join('')
    if (digits.length !== 6 || digits.includes('')) {
      setError('Ingresa el código de 6 dígitos.')
      return
    }
    if (password.length < appConfig.auth.minimumPasswordLength) {
      setError(`La contraseña debe tener al menos ${appConfig.auth.minimumPasswordLength} caracteres.`)
      return
    }
    busyRef.current = true
    setLoading(true)
    setError(null)
    const result = await authApi.confirmPasswordReset({
      identifier: emailMode ? identifier.trim().toLowerCase() : normalizePhone(identifier),
      code: digits,
      new_password: password,
    })
    setLoading(false)
    busyRef.current = false
    if (!result.ok) {
      setError(result.error)
      setCode(['', '', '', '', '', ''])
      return
    }
    toast.success('Contraseña actualizada')
    onDone()
  }, [code, emailMode, identifier, onDone, password])

  if (step === 'identifier') {
    return (
      <AuthShell
        title="Recupera tu cuenta"
        subtitle={emailMode ? 'Escribe tu correo y te enviaremos un código para crear una nueva contraseña.' : 'Escribe tu número y te enviaremos un código para crear una nueva contraseña.'}
        onBack={onBack}
      >
        <form onSubmit={requestCode} className="flex flex-1 flex-col">
          <div className="space-y-4">
            <div className="flex justify-center pb-2">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-brand/20 bg-brand/[0.08] text-brand">
                <KeyRound className="h-6 w-6" strokeWidth={1.9} />
              </div>
            </div>
            {emailMode ? (
              <TextField
                label="Correo electrónico"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="tu@correo.com"
                value={identifier}
                onChange={(event) => setIdentifier(event.target.value)}
                icon={<Mail className="h-[18px] w-[18px]" />}
              />
            ) : (
              <TextField
                label="Número de teléfono"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder="0412 123 4567"
                value={identifier}
                onChange={(event) => setIdentifier(normalizePhoneInput(event.target.value))}
                icon={<Phone className="h-[18px] w-[18px]" />}
              />
            )}
            <FormError message={error} />
          </div>
          <div className="mt-auto pt-8">
            <ActionButton fullWidth type="submit" loading={loading}>
              Enviar código
            </ActionButton>
          </div>
        </form>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      title="Nueva contraseña"
      subtitle={`Ingresa el código que enviamos a ${identifier} y elige una contraseña nueva.`}
      onBack={() => setStep('identifier')}
    >
      <div className="flex flex-1 flex-col">
        <OtpInput
          value={code}
          onChange={setCode}
          disabled={loading}
          error={Boolean(error)}
          onComplete={() => {
            void reset()
          }}
        />
        <div className="mt-4 space-y-2 text-center">
          <p className="text-[13px] text-muted-foreground">
            ¿No llegó?{' '}
            <button
              type="button"
              onClick={() => {
                void resend()
              }}
              disabled={secondsLeft > 0}
              className="font-semibold text-brand disabled:text-muted-foreground/70"
            >
              {secondsLeft > 0 ? `Reenviar en ${secondsLeft}s` : 'Reenviar'}
            </button>
          </p>
          {showDevCode && devCode ? <FormNotice tone="warning" message={`Código de prueba: ${devCode}`} /> : null}
        </div>

        <div className="mt-6 space-y-4">
          <TextField
            label="Nueva contraseña"
            type={showPassword ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder={`Mínimo ${appConfig.auth.minimumPasswordLength} caracteres`}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            icon={<Lock className="h-[18px] w-[18px]" />}
            trailing={
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                className="flex h-10 w-10 items-center justify-center rounded-xl text-muted-foreground transition-colors hover:text-foreground"
              >
                {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            }
          />
          <FormError message={error} />
        </div>

        <div className="mt-auto pt-8">
          <ActionButton
            fullWidth
            onClick={() => {
              void reset()
            }}
            loading={loading}
            disabled={code.some((digit) => !digit) || password.length < appConfig.auth.minimumPasswordLength}
          >
            Actualizar contraseña
          </ActionButton>
        </div>
      </div>
    </AuthShell>
  )
}
