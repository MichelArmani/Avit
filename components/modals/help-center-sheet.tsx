'use client'

import { ChevronDown, Mail, MessageCircle, Phone, ShieldCheck } from 'lucide-react'

import type { LegalKind } from '@/components/modals/legal-sheet'
import { ActionButton } from '@/components/ui-kit/button'
import { Sheet } from '@/components/ui-kit/sheet'
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_WHATSAPP } from '@/lib/config'
import { openExternal } from '@/lib/platform'

const FAQ = [
  {
    question: '¿Cómo pago mi viaje?',
    answer: 'El pago se hace directo al conductor: en efectivo o por Pago Móvil con los datos que aparecen en la pantalla del viaje. Al pagar, marca “Ya realicé el pago” para avisarle.',
  },
  {
    question: '¿Puedo cancelar un viaje?',
    answer: 'Sí, antes de que el viaje inicie. Si cancelas muchas veces, el servicio puede limitarse temporalmente. Si el conductor ya está cerca puede aplicar una penalización.',
  },
  {
    question: '¿Cómo cambio entre pasajero y conductor?',
    answer: 'Desde tu perfil, en “Cambiar de rol”. Para conducir primero debes completar los datos del vehículo y de Pago Móvil.',
  },
  {
    question: '¿Cómo actualizo mis datos de Pago Móvil?',
    answer: 'En el perfil de conductor, sección Pago Móvil, pulsa Editar. Verifica el teléfono, la cédula y el banco antes de guardar.',
  },
  {
    question: 'No encuentro conductores cerca',
    answer: 'Prueba en otro horario o mueve el punto de recogida a una zona con más actividad. El precio y la disponibilidad cambian según la demanda.',
  },
]

export function HelpCenterSheet({
  open,
  onClose,
  onOpenLegal,
}: {
  open: boolean
  onClose: () => void
  onOpenLegal?: (kind: LegalKind) => void
}) {
  const hasChannels = Boolean(SUPPORT_PHONE || SUPPORT_WHATSAPP || SUPPORT_EMAIL)
  const whatsappLink = SUPPORT_WHATSAPP
    ? `https://wa.me/${SUPPORT_WHATSAPP.replace(/\D/g, '')}?text=${encodeURIComponent('Hola, necesito ayuda con Avit.')}`
    : ''

  return (
    <Sheet open={open} onClose={onClose} title="Centro de ayuda" description="Estamos para ayudarte con tu viaje.">
      <div className="space-y-3 pb-2">
        {SUPPORT_WHATSAPP ? (
          <button
            type="button"
            onClick={() => void openExternal(whatsappLink)}
            className="pressable flex w-full items-center gap-3 rounded-2xl border border-[#25D366]/25 bg-[#25D366]/[0.07] px-4 py-3.5 text-left"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#25D366] text-white">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block text-[13.5px] font-semibold text-foreground">WhatsApp</span>
              <span className="block text-[11.5px] text-muted-foreground">Respuesta rápida del equipo de soporte</span>
            </span>
          </button>
        ) : null}

        {SUPPORT_PHONE ? (
          <button
            type="button"
            onClick={() => void openExternal(`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`)}
            className="pressable flex w-full items-center gap-3 rounded-2xl border border-brand/25 bg-brand/[0.06] px-4 py-3.5 text-left"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand text-brand-foreground">
              <Phone className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block text-[13.5px] font-semibold text-foreground">Llamada directa</span>
              <span className="block text-[11.5px] text-muted-foreground">{SUPPORT_PHONE}</span>
            </span>
          </button>
        ) : null}

        {SUPPORT_EMAIL ? (
          <button
            type="button"
            onClick={() => void openExternal(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Ayuda con Avit')}`)}
            className="pressable flex w-full items-center gap-3 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-4 py-3.5 text-left"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-foreground">
              <Mail className="h-5 w-5" />
            </span>
            <span className="flex-1">
              <span className="block text-[13.5px] font-semibold text-foreground">Correo</span>
              <span className="block text-[11.5px] text-muted-foreground">{SUPPORT_EMAIL}</span>
            </span>
          </button>
        ) : null}

        {!hasChannels ? (
          <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-4">
            <p className="text-[13px] font-semibold text-foreground">Canales de soporte en configuración</p>
            <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">
              El equipo de Avit está habilitando la atención directa. Mientras tanto, revisa las preguntas frecuentes o los
              términos del servicio.
            </p>
          </div>
        ) : null}

        <div className="pt-2">
          <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">Preguntas frecuentes</p>
          <div className="divide-y divide-white/[0.05] overflow-hidden rounded-2xl border border-white/[0.06]">
            {FAQ.map((item) => (
              <details key={item.question} className="group bg-white/[0.02] px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[13px] font-medium text-foreground [&::-webkit-details-marker]:hidden">
                  {item.question}
                  <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="mt-2 text-[12px] leading-relaxed text-muted-foreground">{item.answer}</p>
              </details>
            ))}
          </div>
        </div>

        {onOpenLegal ? (
          <div className="flex gap-2 pt-2">
            <ActionButton
              variant="outline"
              size="sm"
              fullWidth
              onClick={() => {
                onClose()
                onOpenLegal('terms')
              }}
            >
              Términos
            </ActionButton>
            <ActionButton
              variant="outline"
              size="sm"
              fullWidth
              onClick={() => {
                onClose()
                onOpenLegal('privacy')
              }}
            >
              Privacidad
            </ActionButton>
          </div>
        ) : null}

        <div className="flex items-center justify-center gap-1.5 pt-3 text-[10.5px] text-muted-foreground/70">
          <ShieldCheck className="h-3 w-3" />
          Soporte oficial de Avit
        </div>
      </div>
    </Sheet>
  )
}
