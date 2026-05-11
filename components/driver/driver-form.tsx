'use client'

import { AlertTriangle, CarFront, CreditCard, ShieldCheck } from 'lucide-react'
import { useMemo, useState } from 'react'
import { toast } from 'sonner'

import { FormError, FormNotice } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { SelectField, TextField } from '@/components/ui-kit/field'
import { driverApi } from '@/lib/api'
import { VENEZUELAN_BANKS } from '@/lib/constants'
import { useAppStore } from '@/lib/store'
import type { DriverProfile } from '@/lib/types'

interface DriverFormState {
  license_number: string
  license_expiry: string
  vehicle_make: string
  vehicle_model: string
  vehicle_year: string
  vehicle_plate: string
  vehicle_color: string
  pagomovil_phone: string
  pagomovil_ci: string
  pagomovil_bank: string
}

const EMPTY: DriverFormState = {
  license_number: '',
  license_expiry: '',
  vehicle_make: '',
  vehicle_model: '',
  vehicle_year: String(new Date().getFullYear()),
  vehicle_plate: '',
  vehicle_color: '',
  pagomovil_phone: '',
  pagomovil_ci: '',
  pagomovil_bank: '',
}

function fromProfile(profile: DriverProfile): DriverFormState {
  return {
    license_number: profile.license_number ?? '',
    license_expiry: profile.license_expiry ? String(profile.license_expiry).slice(0, 10) : '',
    vehicle_make: profile.vehicle_make ?? '',
    vehicle_model: profile.vehicle_model ?? '',
    vehicle_year: String(profile.vehicle_year ?? new Date().getFullYear()),
    vehicle_plate: profile.vehicle_plate ?? '',
    vehicle_color: profile.vehicle_color ?? '',
    pagomovil_phone: profile.pagomovil_phone ?? '',
    pagomovil_ci: profile.pagomovil_ci ?? '',
    pagomovil_bank: profile.pagomovil_bank ?? '',
  }
}

export function DriverForm({
  mode,
  profile,
  onSaved,
  onCancel,
}: {
  mode: 'register' | 'edit'
  profile?: DriverProfile | null
  onSaved: () => void
  onCancel?: () => void
}) {
  const setDriverProfile = useAppStore((state) => state.setDriverProfile)
  const refreshDriverProfile = useAppStore((state) => state.refreshDriverProfile)
  const [form, setForm] = useState<DriverFormState>(() => (profile ? fromProfile(profile) : EMPTY))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const set = (key: keyof DriverFormState, value: string) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!current[key]) return current
      const next = { ...current }
      delete next[key]
      return next
    })
  }

  const today = useMemo(() => new Date().toISOString().slice(0, 10), [])

  const validate = (): boolean => {
    const next: Record<string, string> = {}
    if (form.license_number.trim().length < 5) next.license_number = 'Ingresa el número de licencia.'
    if (!form.license_expiry) next.license_expiry = 'Indica el vencimiento.'
    else if (form.license_expiry < today) next.license_expiry = 'La licencia está vencida.'
    if (form.vehicle_make.trim().length < 2) next.vehicle_make = 'Ingresa la marca.'
    if (form.vehicle_model.trim().length < 1) next.vehicle_model = 'Ingresa el modelo.'
    const year = Number(form.vehicle_year)
    if (!Number.isFinite(year) || year < 1980 || year > new Date().getFullYear() + 1) next.vehicle_year = 'Año inválido.'
    if (form.vehicle_plate.trim().length < 5) next.vehicle_plate = 'Ingresa la placa.'
    if (form.vehicle_color.trim().length < 2) next.vehicle_color = 'Ingresa el color.'
    if (!/^(0412|0414|0416|0424|0426|0410|0420)\d{7}$/.test(form.pagomovil_phone.replace(/[\s-]/g, '')))
      next.pagomovil_phone = 'Usa un número Pago Móvil válido (0412…).'
    if (!/^[VEJPG]\d{6,8}$/i.test(form.pagomovil_ci.replace(/[\s-]/g, ''))) next.pagomovil_ci = 'Formato V-12345678.'
    if (!form.pagomovil_bank) next.pagomovil_bank = 'Selecciona tu banco.'
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (loading) return
    setError(null)
    if (!validate()) return
    setLoading(true)
    const payload = {
      license_number: form.license_number.trim().toUpperCase(),
      license_expiry: form.license_expiry,
      vehicle_make: form.vehicle_make.trim(),
      vehicle_model: form.vehicle_model.trim(),
      vehicle_year: Number(form.vehicle_year),
      vehicle_plate: form.vehicle_plate.trim().toUpperCase(),
      vehicle_color: form.vehicle_color.trim(),
      pagomovil_phone: form.pagomovil_phone.replace(/[\s-]/g, ''),
      pagomovil_ci: form.pagomovil_ci.trim().toUpperCase(),
      pagomovil_bank: form.pagomovil_bank,
    }
    const result = mode === 'register' ? await driverApi.register(payload) : await driverApi.updateProfile(payload)
    if (!result.ok) {
      setLoading(false)
      setError(result.error)
      return
    }
    if (result.data && typeof result.data === 'object' && 'id' in result.data) {
      setDriverProfile(result.data)
    }
    const refreshed = await refreshDriverProfile()
    setLoading(false)
    if (!refreshed) {
      setError('Guardamos tus datos, pero no pudimos actualizar el perfil. Reabre la app.')
      return
    }
    toast.success(mode === 'register' ? '¡Ya eres conductor de Avit!' : 'Datos actualizados')
    onSaved()
  }

  const isExpired = Boolean(profile?.license_expiry && String(profile.license_expiry).slice(0, 10) < today)

  return (
    <form onSubmit={submit} className="space-y-6">
      {isExpired ? (
        <FormNotice tone="warning" message="Tu licencia está vencida. Actualiza la fecha antes de conectarte para conducir." />
      ) : null}

      <section className="space-y-3">
        <div className="flex items-center gap-2 px-1">
          <ShieldCheck className="h-4 w-4 text-brand" />
          <h3 className="text-[12px] font-semibold uppercase tracking-[0.1em] text-muted-foreground">Licencia</h3>
        </div>
        <TextField
          label="Número de licencia"
          value={form.license_number}
          onChange={(event) => set('license_number', event.target.value)}
          placeholder="LIC-12345678"
          autoComplete="off"
          error={errors.license_number}
        />
        <TextField
          label="Vencimiento"
          type="date"
          value={form.license_expiry}
          onChange={(event) => set('license_expiry', event.target.value)}
          min={mode === 'edit' ? undefined : today}
          error={errors.license_expiry}
        />
      </section>