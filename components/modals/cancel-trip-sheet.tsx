'use client'

import { useState } from 'react'

import { ActionButton } from '@/components/ui-kit/button'
import { Sheet } from '@/components/ui-kit/sheet'
import { cn } from '@/lib/utils'

const PASSENGER_REASONS = [
  'Ya no necesito el viaje',
  'El conductor está muy lejos',
  'La espera es muy larga',
  'Cambié de destino',
  'Otro motivo',
]

const DRIVER_REASONS = [
  'No puedo llegar al punto de recogida',
  'El pasajero no responde',
  'Problema con el vehículo',
  'El pasajero no está en el punto',
  'Otro motivo',
]

export function CancelTripSheet({
  open,
  onClose,
  onConfirm,
  isDriver = false,
  loading = false,
}: {
  open: boolean
  onClose: () => void
  onConfirm: (reason: string) => void
  isDriver?: boolean
  loading?: boolean
}) {
  const reasons = isDriver ? DRIVER_REASONS : PASSENGER_REASONS
  const [selected, setSelected] = useState<string>('')
  const [detail, setDetail] = useState('')

  const confirm = () => {
    const reason = selected === 'Otro motivo' && detail.trim() ? detail.trim() : selected
    onConfirm(reason || (isDriver ? 'Cancelado por el conductor' : 'Cancelado por el pasajero'))
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        setSelected('')
        setDetail('')
        onClose()
      }}
      title={isDriver ? 'Cancelar viaje' : 'Cancelar solicitud'}
      description={
        isDriver
          ? 'Cuéntanos qué pasó. Cancelar viajes aceptados afecta tu tasa de cancelación.'
          : 'Si el conductor ya está en camino, puede aplicar una penalización.'
      }
    >
      <div className="space-y-2">
        {reasons.map((reason) => (
          <button
            key={reason}
            type="button"
            onClick={() => setSelected(reason)}
            className={cn(
              'w-full rounded-2xl border px-4 py-3.5 text-left text-[13.5px] transition-colors',
              selected === reason
                ? 'border-brand/40 bg-brand/[0.08] text-foreground'
                : 'border-white/[0.06] bg-white/[0.02] text-muted-foreground hover:text-foreground',
            )}
          >
            {reason}
          </button>
        ))}
        {selected === 'Otro motivo' ? (
          <input
            value={detail}
            onChange={(event) => setDetail(event.target.value)}
            placeholder="Escribe el motivo"
            maxLength={140}
            className="h-12 w-full rounded-2xl border border-white/[0.07] bg-input px-4 text-[13.5px] text-foreground placeholder:text-muted-foreground/60 focus:border-brand/50 focus:outline-none"
          />
        ) : null}
      </div>
      <div className="mt-5 flex gap-3">
        <ActionButton variant="outline" fullWidth onClick={onClose}>
          Seguir con el viaje
        </ActionButton>
        <ActionButton variant="danger" fullWidth onClick={confirm} disabled={!selected} loading={loading}>
          Cancelar
        </ActionButton>
      </div>
    </Sheet>
  )
}
