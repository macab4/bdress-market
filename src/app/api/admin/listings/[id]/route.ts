import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { BOOST_DURATION_DAYS } from '@/lib/catalog'

async function checkAdmin() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user?.email === process.env.ADMIN_EMAIL
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await checkAdmin())) return Response.json({ error: 'Sin permiso' }, { status: 403 })
  const { id } = await params

  const update: { status?: string; photos?: string[]; product_category?: string; product_type?: string; pending_review?: boolean; seller_deprioritized?: boolean; home_boosted?: boolean; featured_until?: string | null } = {}
  try {
    const body = await request.json()
    if (body.status !== undefined) {
      if (!['active', 'paused'].includes(body.status)) throw new Error()
      update.status = body.status
    }
    if (body.photos !== undefined) {
      if (!Array.isArray(body.photos) || body.photos.length === 0 || !body.photos.every((p: unknown) => typeof p === 'string')) throw new Error()
      update.photos = body.photos
    }
    if (body.product_category !== undefined) {
      if (typeof body.product_category !== 'string' || !body.product_category) throw new Error()
      update.product_category = body.product_category
    }
    if (body.product_type !== undefined) {
      if (typeof body.product_type !== 'string' || !body.product_type) throw new Error()
      update.product_type = body.product_type
    }
    if (body.pending_review !== undefined) {
      if (typeof body.pending_review !== 'boolean') throw new Error()
      update.pending_review = body.pending_review
    }
    // Override por prenda del flag de la vendedora (ver
    // profiles.deprioritized) — permite excluir del "final del catálogo" a
    // una prenda puntual sin afectar el resto de sus prendas. No se
    // sobreescribe salvo que cambie seller_id o el flag de la vendedora
    // (ver trigger sync_listing_seller_deprioritized / cascade_seller_deprioritized).
    if (body.seller_deprioritized !== undefined) {
      if (typeof body.seller_deprioritized !== 'boolean') throw new Error()
      update.seller_deprioritized = body.seller_deprioritized
    }
    // "Subir al inicio" — contraparte de seller_deprioritized: la prenda va
    // primero en "Recomendados" (orden en la base, ver page.tsx), sin
    // vencimiento, a diferencia de featured_until.
    if (body.home_boosted !== undefined) {
      if (typeof body.home_boosted !== 'boolean') throw new Error()
      update.home_boosted = body.home_boosted
    }
    // Destacar gratis desde admin — mismo campo que el Boost pagado
    // (featured_until), solo que acá no pasa por Mercado Pago. Mismo
    // período que el boost pagado (BOOST_DURATION_DAYS) para no tener dos
    // duraciones distintas sin motivo.
    if (body.featured !== undefined) {
      if (typeof body.featured !== 'boolean') throw new Error()
      update.featured_until = body.featured
        ? new Date(Date.now() + BOOST_DURATION_DAYS * 24 * 60 * 60 * 1000).toISOString()
        : null
    }
    if (Object.keys(update).length === 0) throw new Error()
  } catch {
    return Response.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  const admin = createAdminClient()
  const { error } = await admin.from('listings').update(update).eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await checkAdmin())) return Response.json({ error: 'Sin permiso' }, { status: 403 })
  const { id } = await params

  const admin = createAdminClient()
  const { error } = await admin.from('listings').delete().eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 500 })
  return Response.json({ ok: true })
}
