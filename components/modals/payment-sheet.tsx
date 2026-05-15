'use client'

import { Check, Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { FormError, FormNotice } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { Sheet } from '@/components/ui-kit/sheet'
import { tripsApi } from '@/lib/api'
import { money } from '@/lib/format'
import type { ActiveTrip } from '@/lib/types'

export function PaymentSheet({
  open,
  onClose,
  trip,
  onConfirmed,
}: {
  open: boolean
  onClose: () => void
  trip: ActiveTrip
  onConfirmed: (status: string) => void
}) {
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setSubmitting(true)
    setError(null)
    const result = await tripsApi.confirmPayment(trip.id)
    setSubmitting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    toast.success('Pago notificado al conductor')
    onConfirmed(result.data?.status ?? 'pending_payment')
    onClose()
  }

  const alreadyConfirmed = Boolean(trip.passenger_payment_confirmed)
  const amount = trip.price

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Pago del viaje"
      description={alreadyConfirmed ? 'Tu pago está en revisión por el conductor.' : 'Paga directo al conductor y confirma para cerrar el viaje.'}
    >
      <div className="space-y-4 pb-2">
        <div className="rounded-3xl border border-brand/20 bg-brand/[0.06] px-5 py-5 text-center">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Total a pagar</p>
          <p className="tabular mt-1 text-[34px] font-semibold leading-none text-foreground">{money(amount)}</p>
          <p className="mt-2 text-[12px] text-muted-foreground">
            a <span className="font-medium text-foreground">{trip.driver?.name ?? 'tu conductor'}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-white/[0.06] px-4 py-3">
          <Wallet className="h-4 w-4 text-brand" />
          <p className="text-[12px] text-muted-foreground">
            Método:{' '}
            <span className="font-medium text-foreground">
              {trip.payment_method === 'cash' ? 'Efectivo' : trip.payment_method ?? 'Efectivo'}
            </span>
          </p>
        </div>

        <FormError message={error} />
        {alreadyConfirmed ? (
          <FormNotice
            tone="warning"
            message="Ya notificaste tu pago. El conductor debe confirmar que lo recibió para completar el viaje."
          />
        ) : (
          <p className="px-1 text-[11.5px] leading-relaxed text-muted-foreground">
            Envía el monto exacto y pulsa el botón de abajo. El conductor verificará el pago antes de finalizar.
          </p>
        )}

        <ActionButton
          fullWidth
          onClick={() => void confirm()}
          loading={submitting}
          disabled={alreadyConfirmed}
          icon={alreadyConfirmed ? <Check className="h-4 w-4" /> : undefined}
        >
          {alreadyConfirmed ? 'Pago notificado' : 'Ya realicé el pago'}
        </ActionButton>
      </div>
    </Sheet>
  )
}
