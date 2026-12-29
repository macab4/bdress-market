'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function AdminListingActions({ listingId, status, sellerDeprioritized, featuredUntil, homeBoosted }: { listingId: string; status: string; sellerDeprioritized?: boolean; featuredUntil?: string | null; homeBoosted?: boolean }) {
  const isFeatured = !!featuredUntil && new Date(featuredUntil) > new Date()
  const router = useRouter()
  const [loading, setLoading] = useState(false)

  async function setStatus(newStatus: string) {
    setLoading(true)
    await fetch(`/api/admin/listings/${listingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: newStatus }),
    })
    router.refresh()
    setLoading(false)
  }

  async function toggleDeprioritized() {
    setLoading(true)
    await fetch(`/api/admin/listings/${listingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ seller_deprioritized: !sellerDeprioritized }),
    })
    router.refresh()
    setLoading(false)
  }

  async function toggleHomeBoosted() {
    setLoading(true)
    await fetch(`/api/admin/listings/${listingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ home_boosted: !homeBoosted }),
    })
    router.refresh()
    setLoading(false)
  }

  async function toggleFeatured() {
    setLoading(true)
    await fetch(`/api/admin/listings/${listingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ featured: !isFeatured }),
    })
    router.refresh()
    setLoading(false)
  }

  async function handleDelete() {
    if (!confirm('¿Eliminar esta prenda de forma permanente? Esta acción no se puede deshacer.')) return
    setLoading(true)
    await fetch(`/api/admin/listings/${listingId}`, { method: 'DELETE' })
    router.refresh()
    setLoading(false)
  }

  return (
    <div className="flex items-center gap-3 flex-shrink-0">
      {status === 'active' && (
        <button onClick={() => setStatus('paused')} disabled={loading}
          className="text-[10px] tracking-widest uppercase text-gray-500 hover:text-black disabled:opacity-50">
          Pausar
        </button>
      )}
      {status === 'paused' && (
        <button onClick={() => setStatus('active')} disabled={loading}
          className="text-[10px] tracking-widest uppercase text-gray-500 hover:text-black disabled:opacity-50">
          Reactivar
        </button>
      )}
      {sellerDeprioritized !== undefined && (
        <button onClick={toggleDeprioritized} disabled={loading}
          className="text-[10px] tracking-widest uppercase text-gray-500 hover:text-black disabled:opacity-50">
          {sellerDeprioritized ? 'Sacar esta prenda del final' : 'Mandar esta prenda al final'}
        </button>
      )}
      {homeBoosted !== undefined && (
        <button onClick={toggleHomeBoosted} disabled={loading}
          className="text-[10px] tracking-widest uppercase text-gray-500 hover:text-black disabled:opacity-50">
          {homeBoosted ? 'Sacar del inicio' : 'Subir al inicio'}
        </button>
      )}
      <button onClick={toggleFeatured} disabled={loading}
        className="text-[10px] tracking-widest uppercase text-gray-500 hover:text-black disabled:opacity-50">
        {isFeatured ? 'Quitar de Destacadas' : 'Destacar gratis'}
      </button>
      <button onClick={handleDelete} disabled={loading}
        className="text-[10px] tracking-widest uppercase text-red-500 hover:text-red-700 disabled:opacity-50">
        Eliminar
      </button>
    </div>
  )
}
