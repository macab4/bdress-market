'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

// Evalúa con IA todas las prendas activas sin nota, en lotes, mostrando el
// avance — pensado para el lote inicial (las nuevas se evalúan solas desde
// la home).
export default function AdminScoreQualityButton({ pending }: { pending: number }) {
  const router = useRouter()
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)

  async function run() {
    setRunning(true)
    let done = 0
    let failed = 0
    for (;;) {
      const res = await fetch('/api/admin/listings/score-quality', { method: 'POST' })
      if (!res.ok) { setProgress('Error al evaluar — intenta de nuevo'); break }
      const r = await res.json() as { scored: number; failed: number; remaining: number }
      done += r.scored
      failed += r.failed
      setProgress(`${done} evaluadas${failed ? ` · ${failed} sin poder evaluar` : ''} · quedan ${r.remaining}`)
      if (r.remaining === 0 || r.scored + r.failed === 0) break
    }
    setRunning(false)
    router.refresh()
  }

  if (pending === 0 && !progress) return null
  return (
    <span className="flex items-center gap-3">
      {progress && <span className="text-[10px] text-gray-400">{progress}</span>}
      <button onClick={run} disabled={running}
        className="text-[10px] tracking-widest uppercase text-[#7fab87] hover:underline disabled:opacity-50">
        {running ? 'Evaluando fotos…' : `Evaluar fotos con IA (${pending} sin nota)`}
      </button>
    </span>
  )
}
