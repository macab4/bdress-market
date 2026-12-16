import { createAdminClient } from '@/lib/supabase/admin'
import { sendEmail, emailLayout } from '@/lib/email'
import { SHIP_DEADLINE_BUSINESS_DAYS } from '@/lib/catalog'

// Se ejecuta diariamente vía Vercel Cron (ver vercel.json).
//
// YA NO CANCELA NADA SOLO. Antes reembolsaba automáticamente las ventas con
// el plazo de despacho vencido, y canceló ventas que sí se habían enviado
// (Vestido Verde y Off Shoulder verde, nov 2026: la etiqueta Chilexpress
// manual no pasa la orden a 'shipped'). Ahora solo le avisa a la admin por
// correo; ella revisa el tracking y, si corresponde, cancela con el botón
// "Reembolsar a compradora" en /admin#atrasados.
export async function GET(request: Request) {
  const authHeader = request.headers.get('authorization')
  if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
    return Response.json({ error: 'Sin autorización' }, { status: 401 })
  }
  if (!process.env.ADMIN_EMAIL) return Response.json({ sent: false, reason: 'no_admin_email' })

  const admin = createAdminClient()
  const deadlineCutoffISO = new Date(Date.now() - SHIP_DEADLINE_BUSINESS_DAYS * 24 * 60 * 60 * 1000).toISOString()

  type Row = {
    id: string; paid_at: string; label_tracking_number: string | null; label_url: string | null
    seller: { name: string } | { name: string }[] | null; listing: { title: string } | { title: string }[] | null
  }
  const { data: overdue, error } = await admin
    .from('orders')
    .select('id, paid_at, label_tracking_number, label_url, seller:profiles!orders_seller_id_fkey(name), listing:listings(title)')
    .eq('status', 'paid')
    .is('international_status', null)
    .not('paid_at', 'is', null)
    .lt('paid_at', deadlineCutoffISO)
    .order('paid_at', { ascending: true }) as unknown as { data: Row[] | null; error: { message: string } | null }

  if (error) return Response.json({ error: error.message }, { status: 500 })
  if (!overdue || overdue.length === 0) return Response.json({ sent: false, overdue: 0 })

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL
  const rows = overdue.map(o => {
    const seller = Array.isArray(o.seller) ? o.seller[0] : o.seller
    const listing = Array.isArray(o.listing) ? o.listing[0] : o.listing
    const paid = new Date(o.paid_at).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short' })
    const label = o.label_tracking_number
      ? `<span style="color:#2f7a3d;">Con etiqueta · ${o.label_tracking_number} — revisa el tracking, probablemente sí se envió</span>`
      : o.label_url
        ? `<span style="color:#2f7a3d;">Con etiqueta subida — revisa el tracking</span>`
        : `<span style="color:#b42318;">Sin etiqueta</span>`
    return `
      <tr>
        <td style="padding: 10px 0; font-size: 13px; color: #444; border-bottom: 1px solid #eee;">
          <a href="${siteUrl}/admin/orders/${o.id}" style="color:#111; font-weight:600;">${listing?.title ?? 'Prenda eliminada'}</a><br/>
          <span style="font-size:12px; color:#888;">Vendedora: ${seller?.name ?? '—'} · Pagado el ${paid}</span><br/>
          <span style="font-size:12px;">${label}</span>
        </td>
      </tr>`
  }).join('')

  await sendEmail({
    to: process.env.ADMIN_EMAIL,
    subject: `${overdue.length} ${overdue.length === 1 ? 'venta atrasada espera' : 'ventas atrasadas esperan'} tu aprobación`,
    html: emailLayout('Ventas con plazo de despacho vencido', `
      <p style="font-size: 14px; color: #444; line-height: 1.6;">
        Estas ventas pasaron los ${SHIP_DEADLINE_BUSINESS_DAYS} días de plazo y siguen como "pagadas".
        <strong>No se canceló ninguna.</strong> Revisa cada una y, si la vendedora no despachó,
        cancélala con el botón "Reembolsar a compradora".
      </p>
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">${rows}</table>
      <p style="text-align: center; margin-top: 24px;">
        <a href="${siteUrl}/admin#atrasados" style="display: inline-block; background: #000; color: #fff; text-decoration: none; padding: 12px 24px; font-size: 11px; letter-spacing: 2px; text-transform: uppercase;">
          Revisar en el admin
        </a>
      </p>
    `),
  })

  return Response.json({ sent: true, overdue: overdue.length })
}
