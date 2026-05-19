'use client'

import { Check, Copy, Loader2, ShieldCheck, Wallet } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { FormError, FormNotice } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { Sheet } from '@/components/ui-kit/sheet'
import { tripsApi } from '@/lib/api'
import { money } from '@/lib/format'
import type { ActiveTrip } from '@/lib/types'

interface PaymentInfo {
  pagomovil: { phone: string; ci: string; bank: string }
  amount: number
  driver_name: string
}

function copyText(value: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    return navigator.clipboard
      .writeText(value)
      .then(() => true)
      .catch(() => false)
  }
  try {
    const element = document.createElement('textarea')
    element.value = value
    element.style.position = 'fixed'
    element.style.opacity = '0'
    document.body.appendChild(element)
    element.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(element)
    return Promise.resolve(ok)
  } catch {
    return Promise.resolve(false)
  }
}

function PaymentRow({
  label,
  value,
  onCopy,
  copied,
}: {
  label: string
  value: string
  onCopy: () => void
  copied: boolean
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground/80">{label}</p>
        <p className="mt-0.5 truncate text-[14px] font-medium text-foreground">{value || 'No registrado'}</p>
      </div>
      <button
        type="button"
        onClick={onCopy}
        disabled={!value}
        aria-label={`Copiar ${label}`}
        className="pressable flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-brand disabled:opacity-30"
      >
        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
      </button>
    </div>
  )
}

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
  const [info, setInfo] = useState<PaymentInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const tripRef = useRef(trip)
  tripRef.current = trip

  useEffect(() => {
    if (!open) return
    let cancelled = false
    const current = tripRef.current
    const fallback = current.driver?.pagomovil
    if (fallback?.phone) {
      setInfo({ pagomovil: fallback, amount: current.price, driver_name: current.driver?.name ?? 'Conductor' })
      setLoading(false)
    } else {
      setLoading(true)
    }
    setError(null)

    const load = async () => {
      const result = await tripsApi.getPaymentInfo(current.id)
      if (cancelled) return
      if (result.ok && result.data) {
        const remote = result.data
        setInfo({
          amount: remote.amount ?? current.price,
          driver_name: remote.driver_name || current.driver?.name || 'Conductor',
          pagomovil: remote.pagomovil?.phone ? remote.pagomovil : fallback ?? { phone: '', ci: '', bank: '' },
        })
      } else if (!fallback?.phone) {
        setError(result.ok ? 'Información de pago no disponible' : result.error)
      }
      setLoading(false)
    }
    void load()

    return () => {
      cancelled = true
    }
  }, [open, trip.id])

  const copy = async (value: string, key: string) => {
    if (!value) return
    const ok = await copyText(value)
    if (ok) {
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(null), 1500)
      toast.success('Copiado al portapapeles')
    } else {
      toast.error('No pudimos copiar. Anota los datos manualmente.')
    }
  }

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
  const amount = info?.amount ?? trip.price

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
            a <span className="font-medium text-foreground">{info?.driver_name ?? trip.driver?.name ?? 'tu conductor'}</span>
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

        {loading ? (
          <div className="flex items-center justify-center gap-2 py-6 text-[12.5px] text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin text-brand" />
            Cargando datos de Pago Móvil
          </div>
        ) : info?.pagomovil?.phone ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 px-1">
              <ShieldCheck className="h-3.5 w-3.5 text-brand" />
              <p className="text-[11px] font-semibold uppercase tracking-[0.1em] text-muted-foreground/80">Pago Móvil</p>
            </div>
            <PaymentRow
              label="Teléfono"
              value={info.pagomovil.phone}
              onCopy={() => void copy(info.pagomovil.phone, 'phone')}
              copied={copiedKey === 'phone'}
            />
            <PaymentRow
              label="Cédula"
              value={info.pagomovil.ci}
              onCopy={() => void copy(info.pagomovil.ci, 'ci')}
              copied={copiedKey === 'ci'}
            />
            <PaymentRow
              label="Banco"
              value={info.pagomovil.bank}
              onCopy={() => void copy(info.pagomovil.bank, 'bank')}
              copied={copiedKey === 'bank'}
            />
          </div>
        ) : (
          <FormNotice
            tone="warning"
            message="El conductor no tiene Pago Móvil registrado. Paga en efectivo y confirma el pago."
          />
        )}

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
