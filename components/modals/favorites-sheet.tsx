'use client'

import { ArrowLeft, Edit3, Loader2, MapPin, Plus, Search, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { FormError } from '@/components/auth/auth-shell'
import { ActionButton } from '@/components/ui-kit/button'
import { TextField } from '@/components/ui-kit/field'
import { EmptyState } from '@/components/ui-kit/display'
import { Sheet } from '@/components/ui-kit/sheet'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { SEARCH_DEBOUNCE_MS } from '@/lib/config'
import { searchPlaces } from '@/lib/geo'
import { useAppStore } from '@/lib/store'
import type { FavoritePlace, GeoPoint, PlaceSearchResult } from '@/lib/types'

export function FavoritesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const favorites = useAppStore((state) => state.favorites)
  const saveFavorites = useAppStore((state) => state.saveFavorites)
  const location = useAppStore((state) => state.location)
  const [mode, setMode] = useState<'list' | 'form'>('list')
  const [editingId, setEditingId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [coordinates, setCoordinates] = useState<GeoPoint | undefined>()
  const [results, setResults] = useState<PlaceSearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const debouncedAddress = useDebouncedValue(address, SEARCH_DEBOUNCE_MS)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) {
      setMode('list')
      setEditingId(null)
      setName('')
      setAddress('')
      setCoordinates(undefined)
      setResults([])
      setError(null)
    }
  }, [open])

  useEffect(() => {
    if (!open || mode !== 'form') return
    const term = debouncedAddress.trim()
    if (term.length < 2 || coordinates) {
      setResults([])
      setSearching(false)
      return
    }
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setSearching(true)
    void searchPlaces(term, location, controller.signal)
      .then((places) => {
        if (!controller.signal.aborted) setResults(places)
      })
      .finally(() => {
        if (!controller.signal.aborted) setSearching(false)
      })
    return () => controller.abort()
  }, [debouncedAddress, mode, open, coordinates, location])

  const startAdd = () => {
    setMode('form')
    setEditingId(null)
    setName('')
    setAddress('')
    setCoordinates(undefined)
    setResults([])
    setError(null)
  }

  const startEdit = (place: FavoritePlace) => {
    setMode('form')
    setEditingId(place.id)
    setName(place.name)
    setAddress(place.address)
    setCoordinates(place.coordinates)
    setResults([])
    setError(null)
  }

  const submit = async () => {
    if (name.trim().length < 2) {
      setError('Ponle un nombre al lugar.')
      return
    }
    if (address.trim().length < 5) {
      setError('Escribe una dirección válida.')
      return
    }
    if (favorites.length >= 20 && !editingId) {
      setError('Puedes guardar hasta 20 lugares.')
      return
    }
    const entry: FavoritePlace = {
      id: editingId ?? `fav_${Date.now()}`,
      name: name.trim(),
      address: address.trim(),
      coordinates,
    }
    const next = editingId ? favorites.map((place) => (place.id === editingId ? entry : place)) : [...favorites, entry]
    setSaving(true)
    const result = await saveFavorites(next)
    setSaving(false)
    if (!result.ok) {
      setError(result.error ?? 'No pudimos guardar el lugar.')
      return
    }
    toast.success(editingId ? 'Lugar actualizado' : 'Lugar guardado')
    setMode('list')
    setEditingId(null)
    setName('')
    setAddress('')
    setCoordinates(undefined)
  }

  const remove = async (place: FavoritePlace) => {
    const next = favorites.filter((item) => item.id !== place.id)
    const result = await saveFavorites(next)
    if (!result.ok) {
      toast.error(result.error ?? 'No pudimos eliminar el lugar')
      return
    }
    toast.success('Lugar eliminado')
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={mode === 'list' ? 'Lugares guardados' : editingId ? 'Editar lugar' : 'Nuevo lugar'}
      description={mode === 'list' ? 'Tus direcciones de siempre, a un toque.' : 'Búscalo en el mapa para usarlo al pedir un viaje.'}
      showClose
    >
      {mode === 'list' ? (
        <div className="space-y-2 pb-2">
          <button
            type="button"
            onClick={startAdd}
            className="pressable flex w-full items-center gap-3 rounded-2xl border border-dashed border-brand/30 bg-brand/[0.04] px-4 py-4 text-left"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/15 text-brand">
              <Plus className="h-4 w-4" />
            </span>
            <span className="flex-1 text-[13.5px] font-medium text-foreground">Agregar un lugar</span>
          </button>
          {favorites.length === 0 ? (
            <EmptyState
              icon={MapPin}
              title="Aún no tienes lugares"
              description="Guarda tu casa o tu trabajo para pedir un viaje en segundos."
            />
          ) : (
            favorites.map((place) => (
              <div key={place.id} className="flex items-center gap-3 rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-brand">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13.5px] font-medium text-foreground">{place.name}</p>
                  <p className="truncate text-[11.5px] text-muted-foreground">{place.address}</p>
                </div>
                <button
                  type="button"
                  onClick={() => startEdit(place)}
                  aria-label={`Editar ${place.name}`}
                  className="pressable flex h-8 w-8 items-center justify-center rounded-lg bg-white/[0.05] text-muted-foreground hover:text-foreground"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void remove(place)}
                  aria-label={`Eliminar ${place.name}`}
                  className="pressable flex h-8 w-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        <div className="space-y-4 pb-2">
          <button
            type="button"
            onClick={() => setMode('list')}
            className="flex items-center gap-1.5 text-[12px] font-medium text-muted-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Volver a la lista
          </button>
          <TextField label="Nombre" value={name} onChange={(event) => setName(event.target.value)} placeholder="Casa, Trabajo, Gimnasio" maxLength={40} />
          <div>
            <TextField
              label="Dirección"
              value={address}
              onChange={(event) => {
                setAddress(event.target.value)
                setCoordinates(undefined)
              }}
              placeholder="Buscar dirección"
              icon={<Search className="h-[18px] w-[18px]" />}
              trailing={searching ? <Loader2 className="mr-3 h-4 w-4 animate-spin text-brand" /> : null}
            />
            {results.length > 0 ? (
              <div className="mt-2 max-h-56 overflow-y-auto rounded-2xl border border-white/[0.07] bg-card">
                {results.map((result) => (
                  <button
                    key={result.id}
                    type="button"
                    onClick={() => {
                      setAddress(result.description || result.main_text)
                      setCoordinates({ lat: result.lat, lng: result.lng })
                      setResults([])
                    }}
                    className="flex w-full items-start gap-2 border-b border-white/[0.05] px-3 py-2.5 text-left last:border-0 hover:bg-white/[0.04]"
                  >
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                    <span className="min-w-0">
                      <span className="block truncate text-[12.5px] font-medium text-foreground">{result.main_text}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{result.secondary_text}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : null}
            {coordinates ? (
              <p className="mt-1.5 px-1 text-[11px] text-success">Ubicación confirmada en el mapa</p>
            ) : (
              <p className="mt-1.5 px-1 text-[11px] text-muted-foreground">Selecciona un resultado para guardar la ubicación exacta.</p>
            )}
          </div>
          <FormError message={error} />
          <ActionButton fullWidth loading={saving} onClick={() => void submit()} disabled={!name.trim() || !address.trim()}>
            {editingId ? 'Guardar cambios' : 'Guardar lugar'}
          </ActionButton>
        </div>
      )}
    </Sheet>
  )
}
