'use client'

import { AnimatePresence, motion } from 'framer-motion'
import { useCallback, useState } from 'react'

import { ForgotPasswordScreen } from '@/components/auth/forgot-password-screen'
import { LoginScreen } from '@/components/auth/login-screen'
import { RegisterScreen, type RegistrationDraft } from '@/components/auth/register-screen'
import { VerifyScreen } from '@/components/auth/verify-screen'
import { WelcomeScreen } from '@/components/auth/welcome-screen'
import { showVerificationCode } from '@/config/app.config'
import { useBackHandler } from '@/hooks/use-back-handler'

type AuthStep = 'welcome' | 'login' | 'register' | 'verify' | 'forgot'
type VerifyOrigin = 'login' | 'register'

export function AuthFlow() {
  const [step, setStep] = useState<AuthStep>('welcome')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [draft, setDraft] = useState<RegistrationDraft | null>(null)
  const [devCode, setDevCode] = useState<string | null>(null)
  const [origin, setOrigin] = useState<VerifyOrigin>('login')

  const goBack = useCallback(() => {
    if (step === 'welcome') return false
    if (step === 'verify') {
      setStep('login')
    } else if (step === 'forgot') {
      setStep('login')
    } else {
      setStep('welcome')
    }
    return true
  }, [step])

  useBackHandler(goBack, true)

  return (
    <div className="relative min-h-dvh bg-background">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
          className="min-h-dvh"
        >
          {step === 'welcome' ? (
            <WelcomeScreen onLogin={() => setStep('login')} onRegister={() => setStep('register')} />
          ) : null}

          {step === 'login' ? (
            <LoginScreen
              onBack={() => setStep('welcome')}
              onRegister={() => setStep('register')}
              onForgot={() => setStep('forgot')}
              onVerify={(value, secret, code) => {
                setPhone(value)
                setPassword(secret)
                setDraft(null)
                setDevCode(code ?? null)
                setOrigin('login')
                setStep('verify')
              }}
            />
          ) : null}

          {step === 'register' ? (
            <RegisterScreen
              onBack={() => setStep('welcome')}
              onLogin={() => setStep('login')}
              onContinue={(value, code) => {
                setDraft(value)
                setPhone(value.phone_number)
                setPassword('')
                setDevCode(code ?? null)
                setOrigin('register')
                setStep('verify')
              }}
            />
          ) : null}

          {step === 'verify' ? (
            <VerifyScreen
              phone={phone}
              draft={draft}
              password={draft ? undefined : password}
              initialDevCode={showVerificationCode ? devCode : null}
              onBack={() => setStep(origin === 'register' ? 'login' : 'register')}
              onNeedsLogin={() => {
                setStep('login')
              }}
            />
          ) : null}

          {step === 'forgot' ? (
            <ForgotPasswordScreen onBack={() => setStep('login')} onDone={() => setStep('login')} />
          ) : null}
        </motion.div>
      </AnimatePresence>
    </div>
  )
}
