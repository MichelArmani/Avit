'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'

import { FormError } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { RatingStars } from '@/components/ui-kit/rating-stars'
import { Sheet } from '@/components/ui-kit/sheet'
import { TextAreaField } from '@/components/ui-kit/field'
import { tripsApi } from '@/lib/api'

export function RatingSheet({
  open,
  onClose,
  tripId,
  name,
  mode,
  onRated,
}: {
  open: boolean
  onClose: () => void
  tripId: string
  name: string
  mode: 'passenger' | 'driver'
  onRated: () => void
}) {
  const [rating, setRating] = useState(0)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setRating(0)
    setComment('')
    setError(null)
  }, [open])

  const submit = async () => {
    if (rating < 1) {
      setError('Selecciona una calificación de 1 a 5 estrellas.')
      return
    }
    setLoading(true)
    setError(null)
    const result = await tripsApi.rateTrip(tripId, rating, comment.trim() || undefined)
    setLoading(false)
    if (!result.ok) {
      setError(result.error)
      return
    }
    setRating(0)
    setComment('')
    toast.success('¡Gracias por calificar!')
    onRated()
    onClose()
  }

  return (
    <Sheet
      open={open}
      onClose={() => {
        setError(null)
        onClose()
      }}
      title={mode === 'passenger' ? 'Califica tu viaje' : 'Califica al pasajero'}
      description={
        mode === 'passenger'
          ? `¿Cómo fue tu experiencia con ${name}?`
          : `¿Cómo fue el viaje con ${name}?`
      }
    >
      <div className="flex flex-col items-center gap-5 pb-2">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand/[0.08] text-[24px] font-semibold text-brand">
          {name.trim().charAt(0).toUpperCase() || 'A'}
        </div>
        <RatingStars value={rating} onChange={setRating} size={34} disabled={loading} />
        <p className="text-[12px] text-muted-foreground">
          {rating === 0 ? 'Toca las estrellas para calificar' : rating >= 4 ? '¡Excelente!' : rating === 3 ? 'Puede mejorar' : 'Lo revisaremos'}
        </p>
        <TextAreaField
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          placeholder="Cuéntanos algo más (opcional)"
          rows={3}
          maxLength={280}
          className="text-[13.5px]"
        />
        <FormError message={error} />
        <div className="flex w-full gap-3">
          <ActionButton
            variant="outline"
            fullWidth
            onClick={() => {
              onClose()
            }}
          >
            Ahora no
          </ActionButton>
          <ActionButton fullWidth loading={loading} onClick={() => void submit()} disabled={rating === 0}>
            Enviar
          </ActionButton>
        </div>
      </div>
    </Sheet>
  )
}
