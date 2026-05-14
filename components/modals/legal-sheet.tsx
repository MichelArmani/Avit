'use client'

import { useState } from 'react'

import { Sheet } from '@/components/ui-kit/sheet'
import { cn } from '@/lib/utils'

export type LegalKind = 'terms' | 'privacy'

const TERMS = [
  {
    title: '1. Servicio',
    body: 'Avit conecta pasajeros con conductores independientes. El servicio de transporte es prestado por el conductor, quien es responsable del vehículo, de su documentación y de cumplir las normas de tránsito.',
  },
  {
    title: '2. Cuenta',
    body: 'Debes ser mayor de edad y mantener actualizados tus datos. Eres responsable de la confidencialidad de tu contraseña y de toda actividad realizada desde tu cuenta.',
  },
  {
    title: '3. Viajes y tarifas',
    body: 'La tarifa se muestra antes de solicitar el viaje y puede variar por distancia, tiempo, tipo de vehículo y demanda. El pago se realiza directamente al conductor en efectivo o Pago Móvil, según la información mostrada en la aplicación.',
  },
  {
    title: '4. Cancelaciones',
    body: 'Puedes cancelar antes de que el viaje inicie. Cancelaciones reiteradas o el uso indebido del servicio pueden limitar el acceso a la plataforma.',
  },
  {
    title: '5. Seguridad',
    body: 'Verificamos la identidad y los datos del vehículo del conductor. Si detectas un problema de seguridad durante un viaje, finalízalo y repórtalo desde el centro de ayuda.',
  },
  {
    title: '6. Obligaciones del conductor',
    body: 'El conductor debe mantener la licencia vigente, el vehículo en condiciones, los datos de Pago Móvil correctos y un trato respetuoso. El incumplimiento puede causar la suspensión de la cuenta.',
  },
  {
    title: '7. Limitación',
    body: 'Avit no es una empresa de transporte ni sustituye la responsabilidad del conductor. La plataforma se ofrece "tal cual", sin garantía de disponibilidad continua.',
  },
]

const PRIVACY = [
  {
    title: 'Datos que usamos',
    body: 'Nombre, teléfono, correo opcional, ubicación durante el viaje, información del vehículo y calificaciones. La ubicación se usa para asignar viajes y mostrar el recorrido.',
  },
  {
    title: 'Para qué',
    body: 'Prestar el servicio, conectar pasajeros y conductores, procesar pagos, prevenir fraude, brindar soporte y mejorar la aplicación.',
  },
  {
    title: 'Con quién',
    body: 'El pasajero y el conductor ven el nombre, la calificación y los datos necesarios para el viaje. No vendemos tus datos personales a terceros.',
  },
  {
    title: 'Seguridad',
    body: 'Las comunicaciones viajan cifradas y las contraseñas se almacenan con funciones de hash. Aun así, ningún sistema es completamente infalible.',
  },
  {
    title: 'Ubicación',
    body: 'Solo accedemos a tu ubicación con tu permiso y mientras la aplicación está en uso. Puedes revocarlo en los ajustes del sistema.',
  },
  {
    title: 'Tus derechos',
    body: 'Puedes solicitar acceso, corrección o eliminación de tus datos desde el centro de ayuda. Conservamos el historial de viajes mientras sea necesario para fines operativos y legales.',
  },
]

export function LegalSheet({
  open,
  kind,
  onClose,
}: {
  open: boolean
  kind: LegalKind
  onClose: () => void
}) {
  const [tab, setTab] = useState<LegalKind>(kind)
  const sections = tab === 'terms' ? TERMS : PRIVACY

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={tab === 'terms' ? 'Términos del servicio' : 'Política de privacidad'}
      description="Última actualización: noviembre de 2026"
      className="max-h-[88dvh]"
    >
      <div className="mb-4 flex rounded-full border border-white/[0.07] bg-white/[0.03] p-1">
        {(['terms', 'privacy'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={cn(
              'flex-1 rounded-full px-3 py-2 text-[12.5px] font-semibold transition-colors',
              tab === item ? 'bg-brand text-brand-foreground' : 'text-muted-foreground',
            )}
          >
            {item === 'terms' ? 'Términos' : 'Privacidad'}
          </button>
        ))}
      </div>
      <div className="space-y-5">
        {sections.map((section) => (
          <div key={section.title}>
            <h3 className="text-[13.5px] font-semibold text-foreground">{section.title}</h3>
            <p className="mt-1 text-[12.5px] leading-relaxed text-muted-foreground">{section.body}</p>
          </div>
        ))}
        <p className="border-t border-white/[0.06] pt-4 text-[11.5px] leading-relaxed text-muted-foreground/80">
          Al usar Avit aceptas estas condiciones. Si tienes dudas, escríbenos desde el centro de ayuda.
        </p>
      </div>
    </Sheet>
  )
}
