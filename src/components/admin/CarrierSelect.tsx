'use client'

import { useState } from 'react'
import { CARRIER_LABELS } from '@/lib/shipping/carrierDetection'

const OTHER = '__other'

// Desplegable de transportista con los conocidos + "Otro" (texto libre),
// para no tener que escribir "Chilexpress" a mano en cada etiqueta.
export default function CarrierSelect({ value, onChange, className }: {
  value: string; onChange: (v: string) => void; className: string
}) {
  const [other, setOther] = useState(!CARRIER_LABELS.includes(value))
  const isOther = other || !CARRIER_LABELS.includes(value)

  return (
    <>
      <select
        value={isOther ? OTHER : value}
        onChange={e => {
          if (e.target.value === OTHER) { setOther(true); onChange('') }
          else { setOther(false); onChange(e.target.value) }
        }}
        className={className}
      >
        {CARRIER_LABELS.map(label => <option key={label} value={label}>{label}</option>)}
        <option value={OTHER}>Otro…</option>
      </select>
      {isOther && (
        <input
          value={value}
          onChange={e => onChange(e.target.value)}
          placeholder="Nombre del transportista"
          className={className}
        />
      )}
    </>
  )
}
