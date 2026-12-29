import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { scorePendingListings } from '@/lib/listingQuality'

export const maxDuration = 300

const BATCH_SIZE = 20

// Lote de evaluación de fotos con IA (ver src/lib/listingQuality.ts) — el
// botón de /admin/listings lo llama en loop hasta que remaining llega a 0.
export async function POST() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (user?.email !== process.env.ADMIN_EMAIL) return Response.json({ error: 'Sin permiso' }, { status: 403 })

  const result = await scorePendingListings(createAdminClient(), BATCH_SIZE)
  return Response.json(result)
}
