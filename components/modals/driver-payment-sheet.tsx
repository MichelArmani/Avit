'use client'

import { Check, Wallet } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { FormError, FormNotice } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { Sheet } from '@/components/ui-kit/sheet'
import { driverApi } from '@/lib/api'
import { money } from '@/lib/format'
import type { ActiveTrip } from '@/lib/types'

export function DriverPaymentSheet({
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
  const confirmed = Boolean(trip.driver_payment_confirmed)

  const confirm = async () => {
    setSubmitting(true)
    setError(null)
    const result = await driverApi.confirmPayment(trip.id)
    setSubmitting(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    toast.success('Pago confirmado')
    onConfirmed(result.data?.status ?? 'pending_payment')
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Cobro del viaje"
      description="Confirma cuando hayas recibido el pago del pasajero."
    >
      <div className="space-y-4 pb-2">
        <div className="rounded-3xl border border-brand/20 bg-brand/[0.06] px-5 py-5 text-center">
          <p className="text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Monto del viaje</p>
          <p className="tabular mt-1 text-[34px] font-semibold leading-none text-foreground">{money(trip.price)}</p>
          <p className="mt-2 text-[12px] text-muted-foreground">
            de <span className="font-medium text-foreground">{trip.passenger?.name ?? 'Pasajero'}</span>
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-2xl border border-white/[0.06] px-4 py-3">
          <Wallet className="h-4 w-4 text-brand" />
          <p className="text-[12px] text-muted-foreground">
            Método: <span className="font-medium text-foreground">{trip.payment_method === 'cash' ? 'Efectivo' : trip.payment_method ?? 'Efectivo'}</span>
          </p>
        </div>

        {confirmed ? (
          <FormNotice tone="success" message="Confirmaste este pago. Esperando la confirmación del pasajero." />
        ) : (
          <p className="px-1 text-[11.5px] leading-relaxed text-muted-foreground">
            Verifica el monto recibido antes de confirmar. Cuando ambos confirmen, el viaje pasa a calificación.
          </p>
        )}

        <FormError message={error} />
        <ActionButton
          fullWidth
          onClick={() => void confirm()}
          loading={submitting}
          disabled={confirmed}
          icon={confirmed ? <Check className="h-4 w-4" /> : undefined}
        >
          {confirmed ? 'Pago confirmado' : 'Confirmar pago recibido'}
        </ActionButton>
      </div>
    </Sheet>
  )
}
