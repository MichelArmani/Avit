const PREFIX = 'avit.'

const memory = new Map<string, string>()
let useMemory = false

function pickStore(): Storage | null {
  if (typeof window === 'undefined') return null
  if (useMemory) return null
  try {
    const probe = `${PREFIX}probe`
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return window.localStorage
  } catch {
    useMemory = true
    return null
  }
}

export const storage = {
  get(key: string): string | null {
    const store = pickStore()
    if (store) {
      try {
        return store.getItem(`${PREFIX}${key}`)
      } catch {
        return null
      }
    }
    return memory.get(`${PREFIX}${key}`) ?? null
  },
  set(key: string, value: string): void {
    const store = pickStore()
    if (store) {
      try {
        store.setItem(`${PREFIX}${key}`, value)
        return
      } catch {
        useMemory = true
      }
    }
    memory.set(`${PREFIX}${key}`, value)
  },
  remove(key: string): void {
    const store = pickStore()
    if (store) {
      try {
        store.removeItem(`${PREFIX}${key}`)
      } catch {
        return
      }
    }
    memory.delete(`${PREFIX}${key}`)
  },
  getJSON<T>(key: string, fallback: T): T {
    const raw = this.get(key)
    if (!raw) return fallback
    try {
      return JSON.parse(raw) as T
    } catch {
      return fallback
    }
  },
  setJSON(key: string, value: unknown): void {
    try {
      this.set(key, JSON.stringify(value))
    } catch {
      this.remove(key)
    }
  },
}

export const StorageKeys = {
  token: 'token',
  session: 'session',
  installId: 'install-id',
} as const

export function getInstallId(): string {
  const existing = storage.get(StorageKeys.installId)
  if (existing) return existing
  const random = Math.random().toString(36).slice(2, 10)
  const id = `android_${Date.now().toString(36)}_${random}`
  storage.set(StorageKeys.installId, id)
  return id
}
