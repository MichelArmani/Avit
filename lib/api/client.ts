import { API_BASE_URL, REQUEST_TIMEOUT_MS } from '@/lib/config'
import { storage, StorageKeys } from '@/lib/storage'

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: string; status: number; data?: unknown }

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface RequestOptions {
  method?: HttpMethod
  body?: unknown
  query?: Record<string, string | number | boolean | undefined | null>
  signal?: AbortSignal
  auth?: boolean
  timeoutMs?: number
}

let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

function buildUrl(path: string, query?: RequestOptions['query']): string {
  const base = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`
  if (!query) return base
  const params = new URLSearchParams()
  Object.entries(query).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return
    params.append(key, String(value))
  })
  const serialized = params.toString()
  return serialized ? `${base}?${serialized}` : base
}

async function readPayload(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

function extractError(payload: unknown): string | null {
  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    const candidate = record.error ?? record.message ?? record.detail
    if (typeof candidate === 'string' && candidate.trim()) return candidate.trim()
  }
  if (typeof payload === 'string' && payload.trim() && payload.length < 200) return payload.trim()
  return null
}

function statusMessage(status: number): string {
  if (status === 400) return 'Revisa los datos e inténtalo de nuevo.'
  if (status === 401) return 'Tu sesión expiró. Inicia sesión de nuevo.'
  if (status === 403) return 'No tienes permiso para realizar esta acción.'
  if (status === 404) return 'No encontramos la información solicitada.'
  if (status === 409) return 'La acción no está disponible en este momento.'
  if (status === 429) return 'Demasiados intentos. Espera un momento.'
  if (status >= 500) return 'El servidor no está disponible. Inténtalo más tarde.'
  return 'No pudimos completar la solicitud.'
}

function timeoutResult(): ApiResult<never> {
  return { ok: false, error: 'La conexión tardó demasiado. Inténtalo de nuevo.', status: 0 }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<ApiResult<T>> {
  const method = options.method ?? 'GET'
  const timeoutMs = options.timeoutMs ?? REQUEST_TIMEOUT_MS
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, timeoutMs)

  const detach = (): void => {
    clearTimeout(timer)
    if (options.signal) options.signal.removeEventListener('abort', forwardAbort)
  }

  const forwardAbort = (): void => controller.abort()

  if (options.signal) {
    if (options.signal.aborted) {
      detach()
      return { ok: false, error: 'Solicitud cancelada.', status: 0 }
    }
    options.signal.addEventListener('abort', forwardAbort)
  }

  const headers: Record<string, string> = { Accept: 'application/json' }
  const token = storage.get(StorageKeys.token)
  if (options.auth !== false && token) headers.Authorization = `Bearer ${token}`
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'

  try {
    const response = await fetch(buildUrl(path, options.query), {
      method,
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
      cache: 'no-store',
    })
    const payload = await readPayload(response)

    if (!response.ok) {
      if (response.status === 401 && options.auth !== false) {
        unauthorizedHandler?.()
      }
      const serverError = extractError(payload)
      const errorData =
        payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)
          ? (payload as Record<string, unknown>).data
          : undefined
      return {
        ok: false,
        error: serverError ?? statusMessage(response.status),
        status: response.status,
        data: errorData,
      }
    }

    if (payload && typeof payload === 'object' && 'data' in (payload as Record<string, unknown>)) {
      return { ok: true, data: (payload as Record<string, unknown>).data as T }
    }
    return { ok: true, data: payload as T }
  } catch {
    if (timedOut) return timeoutResult()
    if (options.signal?.aborted) return { ok: false, error: 'Solicitud cancelada.', status: 0 }
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false
    return {
      ok: false,
      error: offline ? 'Sin conexión a internet.' : 'No pudimos conectar con el servidor.',
      status: 0,
    }
  } finally {
    detach()
  }
}
