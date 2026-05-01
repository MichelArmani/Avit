'use client'

import { motion } from 'framer-motion'
import { ArrowRight, CreditCard, MapPinned, ShieldCheck } from 'lucide-react'
import { useState } from 'react'

import { LegalSheet, type LegalKind } from '@/components/modals/legal-sheet'
import { ActionButton } from '@/components/ui-kit/button'
import { BrandMark, Wordmark } from '@/components/ui-kit/brand'

const FEATURES = [
  {
    icon: ShieldCheck,
    title: 'Conductores verificados',
    description: 'Identidad, licencia y vehículo revisados.',
  },
  {
    icon: MapPinned,
    title: 'Rastreo en vivo',
    description: 'Sigue tu viaje en directo.',
  },
  {
    icon: CreditCard,
    title: 'Pago directo',
    description: 'Efectivo o Pago Móvil, sin vueltas.',
  },
]

function RouteArtwork() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
      <svg viewBox="0 0 390 640" className="h-auto w-full" fill="none" preserveAspectRatio="xMidYMin meet">
        <defs>
          <radialGradient id="welcomeGlow" cx="50%" cy="20%" r="60%">
            <stop offset="0%" stopColor="#C8F76C" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#C8F76C" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="welcomeRoute" x1="40" y1="560" x2="350" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#C8F76C" stopOpacity="0.15" />
            <stop offset="45%" stopColor="#C8F76C" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#EFFFC9" stopOpacity="0.4" />
          </linearGradient>
        </defs>
        <rect width="390" height="640" fill="url(#welcomeGlow)" />
        <g stroke="#182119" strokeWidth="18" strokeLinecap="round" opacity="0.8">
          <path d="M-30 170C60 145 120 210 190 185S300 110 420 140" />
          <path d="M-20 300C90 275 120 350 230 320S330 260 420 285" />
          <path d="M60 -20C85 80 55 160 95 240S190 360 165 470" />
          <path d="M300 -20C285 90 330 150 305 250S250 400 285 520" />
        </g>
        <g stroke="#1E2A20" strokeWidth="2" strokeDasharray="2 8" opacity="0.9">
          <path d="M-30 210C60 185 120 250 190 225S300 150 420 180" />
          <path d="M-20 340C90 315 120 390 230 360S330 300 420 325" />
          <path d="M100 -20C125 80 95 160 135 240S230 360 205 470" />
        </g>
        <path
          d="M38 566C82 512 120 520 150 474S170 398 216 372S300 330 318 268S318 206 344 176"
          stroke="url(#welcomeRoute)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray="7 9"
        />
        <circle cx="38" cy="566" r="6" fill="#C8F76C" />
        <circle cx="38" cy="566" r="12" fill="none" stroke="#C8F76C" strokeOpacity="0.25" />
        <g transform="translate(334 156)">
          <path
            d="M10 30C10 30 22 18.5 22 10.6C22 3.9 16.6 -1 10 -1C3.4 -1 -2 3.9 -2 10.6C-2 18.5 10 30 10 30Z"
            fill="#C8F76C"
            stroke="#060907"
            strokeWidth="2"
          />
          <circle cx="10" cy="10.4" r="3.4" fill="#060907" />
        </g>
      </svg>
      <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-background via-background/80 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-background via-background/90 to-transparent" />
    </div>
  )
}

export function WelcomeScreen({
  onLogin,
  onRegister,
}: {
  onLogin: () => void
  onRegister: () => void
}) {
  const [legal, setLegal] = useState<LegalKind | null>(null)

  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-hidden bg-background">
      <RouteArtwork />
      <div className="relative flex flex-1 flex-col px-5">
        <header className="safe-top flex items-center justify-between pt-2">
          <div className="flex items-center gap-2.5">
            <BrandMark size={36} />
            <Wordmark />
          </div>
          <span className="rounded-full border border-white/[0.07] bg-white/[0.04] px-3 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Venezuela
          </span>
        </header>

        <div className="flex flex-1 flex-col justify-center pb-6 pt-10">
          <motion.p
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
            className="mb-4 inline-flex items-center gap-2 self-start rounded-full border border-brand/20 bg-brand/[0.07] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-brand"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-brand" />
            Muévete a tu ritmo
          </motion.p>

          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-[330px] text-[44px] font-semibold leading-[0.98] tracking-[-0.045em] text-foreground"
          >
            Tu viaje,
            <br />
            <span className="brand-text">tu forma.</span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.14 }}
            className="mt-4 max-w-[300px] text-[14.5px] leading-relaxed text-muted-foreground"
          >
            Pide un viaje en segundos, sigue tu ruta en vivo y paga directo al conductor.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.22 }}
            className="glass mt-8 divide-y divide-white/[0.05] rounded-3xl"
          >
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex items-center gap-3.5 px-4 py-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand/[0.1] text-brand">
                  <feature.icon className="h-[18px] w-[18px]" strokeWidth={1.9} />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-foreground">{feature.title}</p>
                  <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">{feature.description}</p>
                </div>
              </div>
            ))}
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.3 }}
          className="safe-bottom space-y-3 pb-5"
        >
          <ActionButton fullWidth onClick={onRegister} iconRight={<ArrowRight className="h-[18px] w-[18px]" />}>
            Crear mi cuenta
          </ActionButton>
          <ActionButton fullWidth variant="ghost" onClick={onLogin}>
            Ya tengo una cuenta
          </ActionButton>
          <p className="px-2 pt-1 text-center text-[11px] leading-relaxed text-muted-foreground/80">
            Al continuar aceptas nuestros{' '}
            <button type="button" onClick={() => setLegal('terms')} className="font-medium text-foreground underline decoration-white/20 underline-offset-2">
              términos
            </button>{' '}
            y la{' '}
            <button type="button" onClick={() => setLegal('privacy')} className="font-medium text-foreground underline decoration-white/20 underline-offset-2">
              política de privacidad
            </button>
          </p>
        </motion.div>
      </div>

      <LegalSheet open={legal !== null} kind={legal ?? 'terms'} onClose={() => setLegal(null)} />
    </div>
  )
}
