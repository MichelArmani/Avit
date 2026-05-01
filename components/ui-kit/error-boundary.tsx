'use client'

import { Component, type ErrorInfo, type ReactNode } from 'react'

import { BrandMark } from '@/components/ui-kit/brand'
import { ActionButton } from '@/components/ui-kit/button'
import { appConfig } from '@/config/app.config'

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error', error, info.componentStack)

    const dsn = appConfig.apiKeys.sentryDsn
    if (!dsn || !appConfig.features.crashReporting) return
    try {
      const body = JSON.stringify({
        message: error.message,
        stack: error.stack,
        componentStack: info.componentStack,
        app: appConfig.app.name,
        version: appConfig.app.version,
        environment: appConfig.app.environment,
      })
      if (typeof navigator !== 'undefined' && 'sendBeacon' in navigator) {
        navigator.sendBeacon(dsn, new Blob([body], { type: 'application/json' }))
      }
    } catch {
      // Nunca dejamos que el reporte de errores rompa la pantalla de recuperación.
    }
  }

  render(): ReactNode {
    if (!this.state.hasError) return this.props.children

    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-8 text-center">
        <BrandMark size={56} />
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-foreground">Algo salió mal</h1>
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            Cerramos la pantalla para proteger tu sesión. Vuelve a abrir Avit para continuar.
          </p>
        </div>
        <ActionButton
          onClick={() => {
            if (typeof window !== 'undefined') window.location.reload()
          }}
          size="md"
        >
          Reintentar
        </ActionButton>
      </div>
    )
  }
}
