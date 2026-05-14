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
          <div>
            <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground/70">Guardados</p>
            <div className="space-y-1">
              {favorites.slice(0, 4).map((place) => (
                <button
                  key={place.id}
                  type="button"
                  disabled={!place.coordinates}
                  onClick={() => {
                    if (!place.coordinates) return
                    onSelect({ address: place.address, lat: place.coordinates.lat, lng: place.coordinates.lng })
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-white/[0.04] disabled:opacity-40"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/[0.05] text-brand">
                    <MapPin className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-foreground">{place.name}</span>
                    <span className="block truncate text-[11.5px] text-muted-foreground">{place.address}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {query.trim().length >= 2 ? (
          <div className="min-h-[120px]">
            {loading && results.length === 0 ? (
              <div className="space-y-2 py-2">
                {[0, 1, 2].map((index) => (
                  <div key={index} className="skeleton h-14 rounded-2xl" />
                ))}
              </div>
            ) : results.length > 0 ? (
              <div className="space-y-1">
                {results.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => onSelect({ address: place.description || place.main_text, lat: place.lat, lng: place.lng })}
                    className="flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition-colors hover:bg-white/[0.04]"
                  >
                    <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.05] text-muted-foreground">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-medium text-foreground">{place.main_text}</span>
                      <span className="mt-0.5 block truncate text-[11.5px] text-muted-foreground">{place.secondary_text}</span>
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-1 py-8 text-center">
                <MapPin className="h-6 w-6 text-muted-foreground/50" />
                <p className="text-[13px] font-medium text-foreground">Sin resultados</p>
                <p className="text-[11.5px] text-muted-foreground">Prueba con otra referencia o fija el punto en el mapa.</p>
              </div>
            )}
          </div>
        ) : null}
      </div>
    </Sheet>
  )
}
