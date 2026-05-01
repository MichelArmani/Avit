'use client'

import { Eye, EyeOff, Lock, Mail, Phone } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { FormError } from '@/components/auth/auth-shell'
import { AuthShell } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { TextField } from '@/components/ui-kit/field'
import { appConfig, emailLoginEnabled, showVerificationCode } from '@/config/app.config'
import { authApi } from '@/lib/api'
import { isEmail, isPhone, normalizePhoneInput, normalizePhone } from '@/lib/format'
import { useAppStore } from '@/lib/store'

export function LoginScreen({
  onBack,
  onRegister,
  onForgot,
  onVerify,
}: {
  onBack: () => void
  onRegister: () => void
  onForgot: (identifier: string) => void
  onVerify: (phone: string, password: string, devCode?: string | null) => void
}) {
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [identifierError, setIdentifierError] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const startSession = useAppStore((state) => state.startSession)
  const emailMode = emailLoginEnabled

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setError(null)
    setIdentifierError(null)
    setPasswordError(null)

    if (emailMode ? !isEmail(identifier) : !isPhone(identifier)) {
      setIdentifierError(emailMode ? 'Ingresa un correo electrónico válido.' : 'Ingresa un número de teléfono válido.')
      return
    }
    if (password.length < appConfig.auth.minimumPasswordLength) {
      setPasswordError(`La contraseña debe tener al menos ${appConfig.auth.minimumPasswordLength} caracteres.`)
      return
    }

    const value = emailMode ? identifier.trim().toLowerCase() : normalizePhone(identifier)
    setLoading(true)
    const result = await authApi.login(value, password)
    setLoading(false)

    if (!result.ok) {
      if (!emailMode && (result.status === 403 || result.error.toLowerCase().includes('not_verified') || result.error.toLowerCase().includes('verific'))) {
        const data = result.data as { dev_code?: string } | undefined
        toast.info('Verifica tu número para continuar.')
        onVerify(value, password, showVerificationCode ? data?.dev_code ?? null : null)
        return
      }
      setError(result.error)
      return
    }

    startSession(result.data)
  }

  return (
    <AuthShell
      title="Bienvenido de vuelta"
      subtitle={emailMode ? 'Ingresa con tu correo electrónico para continuar tu viaje.' : 'Ingresa con tu número de teléfono para continuar tu viaje.'}
      onBack={onBack}
      footer={
        <p className="text-center text-[13px] text-muted-foreground">
          ¿No tienes una cuenta?{' '}
          <button type="button" onClick={onRegister} className="font-semibold text-brand underline-offset-4 hover:underline">
            Regístrate
          </button>
        </p>
      }
    >
      <form onSubmit={submit} className="flex flex-1 flex-col">
        <div className="space-y-4">
          {emailMode ? (
            <TextField
              label="Correo electrónico"
              type="email"
              inputMode="email"
              autoComplete="email"
              enterKeyHint="next"
              placeholder="tu@correo.com"
              value={identifier}
              onChange={(event) => setIdentifier(event.target.value)}
              icon={<Mail className="h-[18px] w-[18px]" />}
              error={identifierError}
            />
          ) : (
            <TextField
              label="Número de teléfono"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              enterKeyHint="next"
              placeholder="0412 123 4567"
              value={identifier}
              onChange={(event) => setIdentifier(normalizePhoneInput(event.target.value))}
              icon={<Phone className="h-[18px] w-[18px]" />}
              error={identifierError}
            />
          )}
          <TextField
            label="Contraseña"
            type={showPassword ? 'text' : 'password'}
            autoComplete="current-password"
            enterKeyHint="go"
            placeholder="Tu contraseña"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            icon={<Lock className="h-[18px] w-[18px]" />}
            error={passwordError}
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
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => onForgot(identifier.trim().toLowerCase())}
              className="text-[12.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              ¿Olvidaste tu contraseña?
            </button>
          </div>
          <FormError message={error} />
        </div>
        <div className="mt-auto pt-8">
          <ActionButton fullWidth type="submit" loading={loading}>
            Iniciar sesión
          </ActionButton>
        </div>
      </form>
    </AuthShell>
  )
}
