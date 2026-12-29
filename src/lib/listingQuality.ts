import Anthropic from '@anthropic-ai/sdk'
import { createAdminClient } from '@/lib/supabase/admin'

type AdminClient = ReturnType<typeof createAdminClient>

let client: Anthropic | null = null
function getClient() {
  if (!client) client = new Anthropic()
  return client
}

const SCHEMA = {
  type: 'object',
  properties: {
    score: { type: 'integer', enum: [1, 2, 3, 4, 5] },
    reason: { type: 'string' },
  },
  required: ['score', 'reason'],
  additionalProperties: false,
} as const

const PROMPT = 'Eres la curadora de B-Dress, un marketplace chileno de ropa de segunda mano '
  + 'enfocado en vestidos de fiesta y moda femenina. Esta es la foto principal de una prenda. '
  + 'Ponle una nota de 1 a 5 según qué tan atractiva se ve en la portada del catálogo:\n'
  + '5 = foto de catálogo: prenda puesta o en maniquí/colgador, bien iluminada, nítida, fondo limpio, prenda llamativa.\n'
  + '4 = buena foto, se aprecia bien la prenda, algún detalle menor.\n'
  + '3 = correcta pero sin gracia (fondo desordenado, luz regular, prenda básica).\n'
  + '2 = poco atractiva: prenda arrugada o tirada sobre una superficie, oscura, mal encuadrada.\n'
  + '1 = muy mala: borrosa, casi no se ve la prenda, o no es una foto de la prenda.\n'
  + 'Juzga la foto y la presentación, no el gusto personal por el estilo. '
  + 'En "reason" explica en una frase corta en español la razón principal de la nota.'

// Nota de calidad visual de la foto principal (ver migración
// 20261104000000_listing_quality_score). null si la IA respondió pero no
// pudo evaluarla (foto rota, respuesta inválida): el llamador marca
// quality_scored_at para no reintentar en loop. Si la API misma falla (sin
// saldo, caída, rate limit) lanza el error, y la prenda queda pendiente para
// reintentar más tarde.
export async function scorePhoto(url: string): Promise<{ score: number; reason: string } | null> {
  const response = await getClient().messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 1024,
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    messages: [{
      role: 'user',
      content: [
        { type: 'image', source: { type: 'url', url } },
        { type: 'text', text: PROMPT },
      ],
    }],
  }).catch(error => {
    // Foto inaccesible o inválida: es un problema de esa prenda, no de la API.
    // Ojo: la falta de saldo también llega como 400 (invalid_request_error),
    // sin un tipo propio; esa sí debe reintentarse más tarde.
    if (error instanceof Anthropic.BadRequestError && !/credit balance/i.test(error.message)) return null
    throw error
  })

  if (!response || response.stop_reason !== 'end_turn') return null
  const textBlock = response.content.find((b): b is Anthropic.Messages.TextBlock => b.type === 'text')
  if (!textBlock) return null
  try {
    const parsed = JSON.parse(textBlock.text) as { score: number; reason: string }
    return parsed.score >= 1 && parsed.score <= 5 ? parsed : null
  } catch {
    return null
  }
}

// Evalúa las prendas activas que todavía no tienen nota, de a CONCURRENCY en
// paralelo. Se llama en segundo plano desde la home (pocas por visita) y
// desde el botón de admin (lotes más grandes).
export async function scorePendingListings(admin: AdminClient, limit: number): Promise<{ scored: number; failed: number; remaining: number }> {
  const { data } = await admin
    .from('listings')
    .select('id, photos')
    .eq('status', 'active')
    .is('quality_scored_at', null)
    .order('created_at', { ascending: false })
    .limit(limit)

  const rows = (data ?? []) as { id: string; photos: string[] | null }[]
  let scored = 0
  let failed = 0
  let apiDown = false
  const CONCURRENCY = 5
  for (let i = 0; i < rows.length && !apiDown; i += CONCURRENCY) {
    await Promise.all(rows.slice(i, i + CONCURRENCY).map(async row => {
      const photo = row.photos?.[0]
      let result: { score: number; reason: string } | null = null
      try {
        result = photo ? await scorePhoto(photo) : null
      } catch (error) {
        // Sin saldo / API caída: no se marca, se reintenta en otra visita.
        console.error('listingQuality: la API no respondió', error instanceof Error ? error.message : error)
        apiDown = true
        failed++
        return
      }
      if (result) scored++
      else failed++
      await admin.from('listings').update({
        quality_score: result?.score ?? null,
        quality_reason: result?.reason ?? null,
        quality_scored_at: new Date().toISOString(),
      }).eq('id', row.id)
    }))
  }

  const { count } = await admin
    .from('listings')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'active')
    .is('quality_scored_at', null)

  return { scored, failed, remaining: count ?? 0 }
}
