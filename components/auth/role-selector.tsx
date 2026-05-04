'use client'

import { motion } from 'framer-motion'
import { ArrowRight, Car, LogOut, ShieldCheck, Sparkles, UserRound } from 'lucide-react'
import { useState } from 'react'

import { LegalSheet, type LegalKind } from '@/components/modals/legal-sheet'
import { ActionButton } from '@/components/ui-kit/button'
import { BrandMark, Wordmark } from '@/components/ui-kit/brand'
import { Pill } from '@/components/ui-kit/display'
import { firstName } from '@/lib/format'
import { useAppStore } from '@/lib/store'

export function RoleSelector() {
  const user = useAppStore((state) => state.user)
  const driverProfile = useAppStore((state) => state.driverProfile)
  const setRole = useAppStore((state) => state.setRole)
  const clearSession = useAppStore((state) => state.clearSession)
  const [legal, setLegal] = useState<LegalKind | null>(null)

  const roles = [
    {
      id: 'passenger' as const,
      index: '01',
      title: 'Pedir un viaje',
      description: 'Muévete por la ciudad con conductores verificados y rastreo en vivo.',
      icon: UserRound,
      meta: 'Pasajero',
    },
    {
      id: 'driver' as const,
      index: '02',
      title: 'Conducir y ganar',
      description: 'Recibe solicitudes cerca de ti y cobra directo, en efectivo o Pago Móvil.',
      icon: Car,
      meta: driverProfile ? 'Conductor verificado' : 'Registro pendiente',
    },
  ]

  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden bg-background">
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand/[0.06] blur-3xl" />
      <div className="flex flex-1 flex-col px-5">
        <header className="safe-top flex items-center justify-between pt-2">
          <div className="flex items-center gap-2.5">
            <BrandMark size={34} />
            <Wordmark />
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-white/[0.06] bg-white/[0.03] px-2.5 py-1.5 text-[10px] font-medium text-muted-foreground sm:flex">
              <ShieldCheck className="h-3 w-3 text-brand" />
              Sesión protegida
            </span>
            <button
              type="button"
              onClick={() => clearSession()}
              aria-label="Cerrar sesión"
              className="pressable flex h-10 w-10 items-center justify-center rounded-full border border-white/[0.07] bg-card text-muted-foreground transition-colors hover:text-foreground"
            >
              <LogOut className="h-[17px] w-[17px]" />
            </button>
          </div>
        </header>

        <div className="flex flex-1 flex-col justify-center py-8">
          <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <Pill tone="brand" className="mb-4">
              <Sparkles className="h-3 w-3" />
              Hola, {firstName(user?.full_name)}
            </Pill>
            <h1 className="max-w-[330px] text-[34px] font-semibold leading-[1.02] tracking-[-0.04em] text-foreground">
              ¿Cómo quieres
              <br />
              usar <span className="brand-text">Avit</span> hoy?
            </h1>
            <p className="mt-3 max-w-[300px] text-[13.5px] leading-relaxed text-muted-foreground">
              Puedes cambiar de rol cuando quieras. Tu cuenta es la misma para viajar y conducir.
            </p>
          </motion.div>

          <div className="mt-8 space-y-3">
            {roles.map((role, index) => (
              <motion.button
                key={role.id}
                type="button"
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 + index * 0.07, duration: 0.4 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => setRole(role.id)}
                className="group relative w-full overflow-hidden rounded-3xl border border-white/[0.07] bg-card p-5 text-left transition-colors hover:border-brand/30 hover:bg-[#111813]"
              >
                <div className="absolute right-4 top-4 text-[11px] font-semibold tracking-[0.18em] text-muted-foreground/40">
                  {role.index}
                </div>
                <div className="flex items-center gap-4">
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand/[0.08] text-brand transition-colors group-hover:bg-brand group-hover:text-brand-foreground">
                    <role.icon className="h-6 w-6" strokeWidth={1.7} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] uppercase tracking-[0.1em] text-muted-foreground/70">{role.meta}</p>
                    <p className="mt-0.5 text-[20px] font-semibold tracking-[-0.02em] text-foreground">{role.title}</p>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{role.description}</p>
                  </div>
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.08] text-muted-foreground transition-colors group-hover:border-brand/40 group-hover:text-brand">
                    <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        </div>

        <div className="safe-bottom pb-5">
          <div className="mb-4 flex items-center justify-center gap-4 text-[11px] text-muted-foreground">
            <button type="button" onClick={() => setLegal('terms')} className="transition-colors hover:text-foreground">
              Términos
            </button>
            <span className="h-1 w-1 rounded-full bg-white/20" />
            <button type="button" onClick={() => setLegal('privacy')} className="transition-colors hover:text-foreground">
              Privacidad
            </button>
            <span className="h-1 w-1 rounded-full bg-white/20" />
            <span>Avit 3.0</span>
          </div>
          <ActionButton fullWidth variant="ghost" size="md" onClick={() => clearSession()}>
            Cerrar sesión
          </ActionButton>
        </div>
      </div>

      <LegalSheet open={legal !== null} kind={legal ?? 'terms'} onClose={() => setLegal(null)} />
    </div>
  )
}
