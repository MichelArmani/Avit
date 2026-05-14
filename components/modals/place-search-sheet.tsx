'use client'

import { Crosshair, Loader2, MapPin, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'

import { Sheet } from '@/components/ui-kit/sheet'
import { TextField } from '@/components/ui-kit/field'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { SEARCH_DEBOUNCE_MS } from '@/lib/config'
import { searchPlaces } from '@/lib/geo'
import type { FavoritePlace, PlaceSearchResult } from '@/lib/types'

export interface SelectedPlace {
  address: string
  lat: number
  lng: number
}

export function PlaceSearchSheet({
  open,
  title,
  onClose,
  onSelect,
  favorites = [],
  onUseCurrent,
  onPickOnMap,
  currentLabel,
}: {
  open: boolean
  title: string
  onClose: () => void
  onSelect: (place: SelectedPlace) => void
  favorites?: FavoritePlace[]
  onUseCurrent?: () => void
  onPickOnMap?: () => void
  currentLabel?: string
}) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceSearchResult[]>([])
  const [loading, setLoading] = useState(false)
  const debounced = useDebouncedValue(query, SEARCH_DEBOUNCE_MS)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!open) return
    setQuery('')
    setResults([])
  }, [open])

  useEffect(() => {
    if (!open) return
    const term = debounced.trim()
    if (term.length < 2) {
      setResults([])
      setLoading(false)
      return
    }
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    const timer = setTimeout(() => {
      void searchPlaces(term, null, controller.signal)
        .then((places) => {
          if (!controller.signal.aborted) setResults(places)
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }, 120)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [debounced, open])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  return (
    <Sheet open={open} onClose={onClose} title={title} showClose initialFocus bodyClassName="px-5">
      <div className="space-y-4">
        <TextField
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Busca una calle, lugar o referencia"
          icon={<Search className="h-[18px] w-[18px]" />}
          autoComplete="off"
          enterKeyHint="search"
          trailing={loading ? <Loader2 className="mr-3 h-4 w-4 animate-spin text-brand" /> : null}
        />
        {currentLabel ? (
          <p className="px-1 text-[11.5px] text-muted-foreground">
            Punto actual: <span className="text-foreground">{currentLabel}</span>
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-2">
          {onUseCurrent ? (
            <button
              type="button"
              onClick={onUseCurrent}
              className="pressable flex items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-3 text-[12px] font-medium text-foreground"
            >
              <Crosshair className="h-4 w-4 text-brand" />
              Mi ubicación
            </button>
          ) : null}
          {onPickOnMap ? (
            <button
              type="button"
              onClick={onPickOnMap}
              className="pressable flex items-center justify-center gap-2 rounded-2xl border border-white/[0.07] bg-white/[0.03] px-3 py-3 text-[12px] font-medium text-foreground"
            >
              <MapPin className="h-4 w-4 text-brand" />
              Fijar en mapa
            </button>
          ) : null}
        </div>

        {favorites.length > 0 && query.trim().length < 2 ? (