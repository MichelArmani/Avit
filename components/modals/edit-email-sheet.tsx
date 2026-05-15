'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { FormError } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { TextField } from '@/components/ui-kit/field'
import { Sheet } from '@/components/ui-kit/sheet'
import { passengerApi } from '@/lib/api'
import { isEmail } from '@/lib/format'
import { useAppStore } from '@/lib/store'

export function EditEmailSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const user = useAppStore((state) => state.user)
  const setUser = useAppStore((state) => state.setUser)
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (open) {
      setEmail(user?.email ?? '')
      setError(null)
    }
  }, [open, user?.email])

  const save = async () => {
    const value = email.trim()
    if (!isEmail(value)) {
      setError('Escribe un correo electrónico válido.')
      return
    }
    setLoading(true)
    setError(null)
    const result = await passengerApi.updateProfile({ email: value })
    setLoading(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setUser(result.data)
    toast.success('Correo actualizado')
    onClose()
  }

  const remove = async () => {
    setRemoving(true)
    setError(null)
    const result = await passengerApi.updateProfile({ email: '' })
    setRemoving(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setUser(result.data)
    toast.success('Correo eliminado')
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Correo electrónico"
      description="Lo usamos para avisos de tu cuenta. Es opcional."
      footer={
        <div className="flex gap-3">
          {user?.email ? (
            <ActionButton variant="danger" fullWidth loading={removing} onClick={() => void remove()}>
              Eliminar
            </ActionButton>
          ) : null}
          <ActionButton fullWidth loading={loading} onClick={() => void save()}>
            Guardar
          </ActionButton>
        </div>
      }
    >
      <div className="space-y-4 pb-2">
        <TextField
          label="Correo electrónico"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder="tu@correo.com"
        />
        <FormError message={error} />
      </div>
    </Sheet>
  )
}
