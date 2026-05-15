'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { FormError } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { TextField } from '@/components/ui-kit/field'
import { Sheet } from '@/components/ui-kit/sheet'
import { passengerApi } from '@/lib/api'
import { useAppStore } from '@/lib/store'

export function EditProfileSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useAppStore((state) => state.user)
  const setUser = useAppStore((state) => state.setUser)
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setName(user?.full_name ?? '')
      setError(null)
    }
  }, [open, user?.full_name])

  const save = async () => {
    const value = name.trim()
    if (value.length < 3) {
      setError('Escribe al menos 3 caracteres.')
      return
    }
    setLoading(true)
    setError(null)
    const result = await passengerApi.updateProfile({ full_name: value })
    setLoading(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setUser(result.data)
    toast.success('Perfil actualizado')
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Información personal"
      description="Así te verán los conductores y pasajeros."
      footer={
        <ActionButton fullWidth loading={loading} onClick={() => void save()}>
          Guardar cambios
        </ActionButton>
      }
    >
      <div className="space-y-4 pb-2">
        <TextField
          label="Nombre completo"
          value={name}
          onChange={(event) => setName(event.target.value)}
          autoComplete="name"
          placeholder="Tu nombre"
          maxLength={100}
        />
        <div className="rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
          <p className="text-[11px] uppercase tracking-[0.08em] text-muted-foreground/80">Teléfono</p>
          <p className="mt-0.5 text-[14px] font-medium text-foreground">{user?.phone_number || 'No registrado'}</p>
          <p className="mt-1 text-[11px] text-muted-foreground">El teléfono no se puede cambiar desde la app.</p>
        </div>
        <FormError message={error} />
      </div>
    </Sheet>
  )
}
