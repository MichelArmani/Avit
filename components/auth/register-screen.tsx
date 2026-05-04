'use client'

import { Check, Eye, EyeOff, Lock, Mail, Phone, User } from 'lucide-react'
import { useState } from 'react'

import { AuthShell, FormError } from '@/components/auth/auth-shell'
import { appConfig, emailLoginEnabled, showVerificationCode } from '@/config/app.config'
import { LegalSheet, type LegalKind } from '@/components/modals/legal-sheet'
import { ActionButton } from '@/components/ui-kit/button'
import { TextField } from '@/components/ui-kit/field'
import { authApi } from '@/lib/api'
import { isEmail, isPhone, normalizePhone, normalizePhoneInput } from '@/lib/format'
import { cn } from '@/lib/utils'

export interface RegistrationDraft {
  full_name: string
  phone_number: string
  email?: string
  password: string
}

export function RegisterScreen({
  onBack,
  onLogin,
  onContinue,
}: {
  onBack: () => void
  onLogin: () => void
  onContinue: (draft: RegistrationDraft, devCode?: string | null) => void
}) {
  const [fullName, setFullName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [accepted, setAccepted] = useState(false)
  const [legal, setLegal] = useState<LegalKind | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})

  const emailMode = emailLoginEnabled

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    const next: Record<string, string> = {}
    if (fullName.trim().length < 3) next.fullName = 'Escribe tu nombre completo.'
    if (!emailMode && !isPhone(phone)) next.phone = 'Ingresa un número de teléfono válido.'
    if (emailMode && !isEmail(email)) next.email = 'Escribe un correo válido.'
    if (!emailMode && appConfig.auth.requireVerificationAfterRegister === false && !isEmail(email)) next.email = 'Escribe un correo válido.'
    if (password.length < appConfig.auth.minimumPasswordLength) next.password = `Usa al menos ${appConfig.auth.minimumPasswordLength} caracteres.`
    if (confirm !== password) next.confirm = 'Las contraseñas no coinciden.'
    if (appConfig.auth.requireTermsAcceptance && !accepted) next.accepted = 'Debes aceptar los términos para continuar.'
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setLoading(true)
    const result = await authApi.register({
      phone_number: normalizePhone(phone),
      full_name: fullName.trim(),
      email: email.trim(),
      password,
    })
    setLoading(false)

    if (!result.ok) {
      setError(result.error)
      return
    }

    onContinue(
      {
        full_name: fullName.trim(),
        phone_number: emailMode ? '' : normalizePhone(phone),
        email: email.trim(),
        password,
      },
      showVerificationCode ? result.data?.dev_code ?? null : null,
    )
  }

  return (
    <AuthShell
      title="Crea tu cuenta"
      subtitle={
        emailMode
          ? 'Solo necesitas tu correo y unos datos básicos para empezar.'
          : 'Solo necesitas tu número y unos datos básicos para empezar.'
      }
      onBack={onBack}
      footer={
        <p className="text-center text-[13px] text-muted-foreground">
          ¿Ya tienes una cuenta?{' '}
          <button type="button" onClick={onLogin} className="font-semibold text-brand underline-offset-4 hover:underline">
            Inicia sesión
          </button>
        </p>
      }
    >
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <div className="space-y-4">
          <TextField
            label="Nombre completo"
            autoComplete="name"
            enterKeyHint="next"
            placeholder="María Fernández"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            icon={<User className="h-[18px] w-[18px]" />}
            error={errors.fullName}
          />
          <TextField
            label="Número de teléfono"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            enterKeyHint="next"
            placeholder="0412 123 4567"
            value={phone}
            onChange={(event) => setPhone(normalizePhoneInput(event.target.value))}
            icon={<Phone className="h-[18px] w-[18px]" />}
            error={errors.phone}
          />
          <TextField
            label="Correo electrónico"
            type="email"
            inputMode="email"
            autoComplete="email"
            enterKeyHint="next"
            placeholder="tu@correo.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            icon={<Mail className="h-[18px] w-[18px]" />}
            error={errors.email}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="Contraseña"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder={`Mínimo ${appConfig.auth.minimumPasswordLength} caracteres`}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              icon={<Lock className="h-[18px] w-[18px]" />}
              error={errors.password}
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
            <TextField
              label="Confirmar contraseña"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Repite tu contraseña"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              icon={<Lock className="h-[18px] w-[18px]" />}
              error={errors.confirm}
            />
          </div>

          {appConfig.auth.requireTermsAcceptance ? (
          <button
            type="button"
            role="checkbox"
            aria-checked={accepted}
            onClick={() => setAccepted((value) => !value)}
            className="flex items-start gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3.5 text-left transition-colors hover:bg-white/[0.04]"
          >
            <span
              className={cn(
                'mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors',
                accepted ? 'border-brand bg-brand text-brand-foreground' : 'border-white/20 bg-transparent',
              )}
            >
              {accepted ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
            </span>
            <span className="text-[12px] leading-relaxed text-muted-foreground">
              Acepto los{' '}
              <span
                role="link"
                tabIndex={0}
                onClick={(event) => {
                  event.stopPropagation()
                  setLegal('terms')
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.stopPropagation()
                    setLegal('terms')
                  }
                }}
                className="font-medium text-foreground underline decoration-white/20 underline-offset-2"
              >
                términos del servicio
              </span>{' '}
              y la{' '}
              <span
                role="link"
                tabIndex={0}
                onClick={(event) => {
                  event.stopPropagation()
                  setLegal('privacy')
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.stopPropagation()
                    setLegal('privacy')
                  }
                }}
                className="font-medium text-foreground underline decoration-white/20 underline-offset-2"
              >
                política de privacidad
              </span>
              .
            </span>
          </button>
          ) : null}
          {appConfig.auth.requireTermsAcceptance && errors.accepted ? <p className="-mt-2 text-xs font-medium text-destructive">{errors.accepted}</p> : null}
          <FormError message={error} />
        </div>
        <div className="mt-auto pt-7">
          <ActionButton fullWidth type="submit" loading={loading}>
            Crear cuenta
          </ActionButton>
        </div>
      </form>

      <LegalSheet open={legal !== null} kind={legal ?? 'terms'} onClose={() => setLegal(null)} />
    </AuthShell>
  )
}
