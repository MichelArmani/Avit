'use client'

import { Loader2, ShieldCheck } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { OtpInput } from '@/components/auth/otp-input'
import type { RegistrationDraft } from '@/components/auth/register-screen'
import { AuthShell, FormError, FormNotice } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { useCountdown } from '@/hooks/use-countdown'
import { appConfig, emailLoginEnabled, showVerificationCode } from '@/config/app.config'
import { authApi } from '@/lib/api'
import { useAppStore } from '@/lib/store'

function maskPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '')
  if (digits.length < 8) return phone
  return `${digits.slice(0, 4)} ••• ${digits.slice(-3)}`
}

export function VerifyScreen({
  phone,
  draft,
  password,
  initialDevCode,
  onBack,
  onNeedsLogin,
  context = 'register',
}: {
  context?: 'login' | 'register'
  phone: string
  draft?: RegistrationDraft | null
  password?: string
  initialDevCode?: string | null
  onBack: () => void
  onNeedsLogin: (phone: string) => void
}) {
  const [code, setCode] = useState<string[]>(['', '', '', '', '', ''])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [resending, setResending] = useState(false)
  const [devCode, setDevCode] = useState<string | null>(initialDevCode ?? null)
  const [resetKey, setResetKey] = useState(0)
  const [resendKey, setResendKey] = useState(0)
  const emailMode = emailLoginEnabled

  const showDevCode =
    showVerificationCode &&
    (emailMode
      ? appConfig.auth.showEmailVerificationCode
      : context === 'register'
        ? appConfig.auth.showSmsCodeVerificationInRegister
        : appConfig.auth.showSmsCodeVerificationInLoginScreen)
  const startSession = useAppStore((state) => state.startSession)
  const { secondsLeft } = useCountdown(60, true, resendKey)
  const busyRef = useRef(false)

  useEffect(() => {
    if (!initialDevCode) return
    setDevCode(initialDevCode)
  }, [initialDevCode])

  const verify = useCallback(
    async (value: string) => {
      if (busyRef.current) return
      if (value.length !== 6 || value=="") return
      busyRef.current = true
      setLoading(true)
      setError(null)

      const verification = await authApi.verifyPhone(phone, value)
      if (!verification.ok) {
        setError(verification.error)
        setCode(['', '', '', '', '', ''])
        setResetKey((key) => key + 1)
        setLoading(false)
        busyRef.current = false
        return
      }

      if (draft) {
        const completion = await authApi.completeRegistration({
          phone_number: draft.phone_number,
          full_name: draft.full_name,
          email: draft.email,
          password: draft.password,
        })
        if (!completion.ok) {
          setError(completion.error)
          setLoading(false)
          busyRef.current = false
          return
        }
        toast.success('Cuenta verificada')
        startSession(completion.data)
        return
      }

      if (password) {
        const session = await authApi.login(phone, password)
        if (!session.ok) {
          setError(session.error)
          setLoading(false)
          busyRef.current = false
          return
        }
        toast.success('Número verificado')
        startSession(session.data)
        return
      }

      toast.success('Número verificado, inicia sesión')
      setLoading(false)
      busyRef.current = false
      onNeedsLogin(phone)
    },
    [draft, onNeedsLogin, password, phone, startSession],
  )

  const resend = async () => {
    if (resending || secondsLeft > 0) return
    setResending(true)
    setError(null)
    const result = await authApi.resendCode(phone)
    setResending(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    if (result.data?.dev_code) setDevCode(result.data.dev_code)
    setResendKey((key) => key + 1)
    toast.success('Código reenviado')
  }

  const useDevCode = () => {
    if (!devCode) return
    const digits = devCode.replace(/\D/g, '').slice(0, 6).split('')
    while (digits.length < 6) digits.push('')
    setCode(digits)
    void verify(digits.join(''))
  }

  return (
    <AuthShell
      title="Confirma tu número"
      subtitle={`Enviamos un código de 6 dígitos a ${maskPhone(phone)}.`}
      onBack={onBack}
    >
      <div className="flex flex-1 flex-col">
        <div className="mb-6 flex justify-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-brand/20 bg-brand/[0.08] text-brand">
            <ShieldCheck className="h-6 w-6" strokeWidth={1.9} />
          </div>
        </div>

        <OtpInput
          key={resetKey}
          value={code}
          onChange={setCode}
          onComplete={(value) => {
            void verify(value)
          }}
          disabled={loading}
          error={Boolean(error)}
        />

        <div className="mt-4 space-y-3">
          {loading ? (
            <div className="flex items-center justify-center gap-2 text-[13px] text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin text-brand" />
              Verificando código
            </div>
          ) : (
            <p className="text-center text-[13px] text-muted-foreground">
              ¿No recibiste el código?{' '}
              <button
                type="button"
                onClick={() => {
                  void resend()
                }}
                disabled={secondsLeft > 0 || resending}
                className="font-semibold text-brand disabled:text-muted-foreground/70"
              >
                {resending ? 'Enviando…' : secondsLeft > 0 ? `Reenviar en ${secondsLeft}s` : 'Reenviar'}
              </button>
            </p>
          )}
          <FormError message={error} />
          {showDevCode && devCode ? (
            <div className="space-y-2">
              <FormNotice tone="warning" message={`Código de verificación de prueba: ${devCode}`} />
              <ActionButton fullWidth variant="outline" size="md" onClick={useDevCode} loading={loading}>
                Usar código de prueba
              </ActionButton>
            </div>
          ) : null}
        </div>

        <div className="mt-auto pt-8">
          <ActionButton
            fullWidth
            variant="secondary"
            onClick={() => {
              void verify(code.join(''))
            }}
            disabled={loading || code.some((digit) => !digit)}
            loading={loading}
          >
            Verificar número
          </ActionButton>
        </div>
      </div>
    </AuthShell>
  )
}
