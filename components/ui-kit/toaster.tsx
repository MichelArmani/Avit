'use client'

import { Toaster as Sonner } from 'sonner'

export function AppToaster() {
  return (
    <Sonner
      position="top-center"
      theme="dark"
      offset="calc(env(safe-area-inset-top, 0px) + 14px)"
      duration={3200}
      gap={10}
      visibleToasts={3}
      closeButton={false}
      style={{ zIndex: 200 }}
      toastOptions={{
        style: {
          background: '#0F1612',
          border: '1px solid rgba(255,255,255,0.08)',
          color: '#F3F7F1',
          borderRadius: '16px',
          fontSize: '13px',
          boxShadow: '0 18px 50px -20px rgba(0,0,0,0.85)',
        },
        className: 'avit-toast',
      }}
    />
  )
}
