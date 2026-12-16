import Link from 'next/link'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminUser } from '@/lib/admin-auth'
import { Order } from '@/types'
import { ORDER_STATUS_CONFIG, shipDeadline, daysUntilRelease } from '@/lib/catalog'
import AdminNav from '@/components/admin/AdminNav'
import RefundOrderButton from '@/components/admin/RefundOrderButton'

const OVERDUE_SHIP_DAYS = 7

function daysAgoISOString(days: number): string {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
}

type AdminOrder = Order & {
  listing: { title: string } | null
  buyer: { name: string } | null
  seller: { name: string } | null
}

const PROGRESS_STEPS = ['Pagado', 'Etiqueta', 'Despachado', 'Entregado', 'Completado']

function fechaCorta(iso: string | Date): string {
  return new Date(iso).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short' })
}

// Barra de etapas para las órdenes en curso (pedido 2026-10-18: con solo
// el badge "Pagado" no se veía en qué parte del proceso iba cada una ni
// qué faltaba). Devuelve null para estados finales — ahí basta el badge.
function orderProgress(order: Order): { step: number; detail: string; alert: boolean } | null {
  const tieneEtiqueta = !!(order.label_url || order.courier_tracking_number || order.label_tracking_number)
  switch (order.status) {
    case 'paid': {
      const deadline = order.paid_at ? shipDeadline(order.paid_at) : null
      const vencido = !!deadline && deadline.getTime() < Date.now()
      const plazo = deadline ? ` · despachar antes del ${fechaCorta(deadline)}${vencido ? ' (vencido)' : ''}` : ''
      return tieneEtiqueta
        ? { step: 1, detail: `Etiqueta lista, falta despachar${plazo}`, alert: vencido }
        : { step: 0, detail: `${order.label_requested_at ? 'Etiqueta pedida, falta generarla' : 'Falta etiqueta'}${plazo}`, alert: vencido }
    }
    case 'shipped':
      return { step: 2, detail: `En camino${order.shipped_at ? ` desde el ${fechaCorta(order.shipped_at)}` : ''}`, alert: false }
    case 'delivered':
      return { step: 3, detail: `Entregado · pago a la vendedora en ${daysUntilRelease(order.confirmed_at)}`, alert: false }
    default:
      return null
  }
}

export default async function AdminPage() {
  await requireAdminUser()

  const admin = createAdminClient()
  const overdueCutoff = daysAgoISOString(OVERDUE_SHIP_DAYS)

  const [{ count: userCount }, { data: listings }, { data: orders }, { data: overdueOrders }, { data: labelsPending }] = await Promise.all([
    admin.from('profiles').select('*', { count: 'exact', head: true }),
    admin.from('listings').select('status'),
    admin
      .from('orders')
      .select('*, listing:listings(title), buyer:profiles!orders_buyer_id_fkey(name), seller:profiles!orders_seller_id_fkey(name)')
      .order('created_at', { ascending: false })
      .limit(100) as unknown as Promise<{ data: AdminOrder[] | null }>,
    admin
      .from('orders')
      .select('*, listing:listings(title), seller:profiles!orders_seller_id_fkey(name)')
      .eq('status', 'paid')
      .lt('paid_at', overdueCutoff)
      .order('paid_at', { ascending: true }) as unknown as Promise<{ data: AdminOrder[] | null }>,
    // Toda orden local pagada sin etiqueta todavía — no solo las que la
    // vendedora ya pidió desde Mis ventas: antes una venta recién pagada no
    // aparecía acá hasta que ella apretara "Generar etiqueta".
    admin
      .from('orders')
      .select('*, listing:listings(title), seller:profiles!orders_seller_id_fkey(name)')
      .eq('status', 'paid')
      .is('international_status', null)
      .is('label_url', null)
      .is('label_tracking_number', null)
      .is('courier_tracking_number', null)
      .order('paid_at', { ascending: true }) as unknown as Promise<{ data: AdminOrder[] | null }>,
  ])

  const allListings = listings ?? []
  const allOrders = orders ?? []
  const overdue = overdueOrders ?? []
  // Las que la vendedora ya pidió primero (esperan solo a la admin).
  const pendingLabels = [...(labelsPending ?? [])].sort((a, b) => Number(!a.label_requested_at) - Number(!b.label_requested_at))

  const activeListings = allListings.filter(l => l.status === 'active').length
  const soldListings = allListings.filter(l => l.status === 'sold').length
  const pausedListings = allListings.filter(l => l.status === 'paused').length

  const realOrders = allOrders.filter(o => o.status !== 'pending_payment' && o.status !== 'cancelled')
  const totalGMV = realOrders.reduce((sum, o) => sum + o.amount, 0)
  const totalCommission = realOrders.reduce((sum, o) => sum + o.commission, 0)
  const totalProcessingFee = realOrders.reduce((sum, o) => sum + o.processing_fee, 0)
  const netRevenue = totalCommission - totalProcessingFee

  const stats: { label: string; value: string | number; href?: string }[] = [
    { label: 'Usuarias', value: userCount ?? 0, href: '/admin/users' },
    { label: 'Prendas activas', value: activeListings, href: '/admin/listings?status=active' },
    { label: 'Prendas vendidas', value: soldListings, href: '/admin/listings?status=sold' },
    { label: 'Prendas pausadas', value: pausedListings, href: '/admin/listings?status=paused' },
    { label: 'GMV total', value: `$${totalGMV.toLocaleString('es-CL')}`, href: '#ordenes' },
    { label: 'Protección BDress cobrada', value: `$${totalCommission.toLocaleString('es-CL')}`, href: '#ordenes' },
    { label: 'Procesamiento (a vendedoras)', value: `$${totalProcessingFee.toLocaleString('es-CL')}`, href: '#ordenes' },
    { label: 'Ingreso neto Bdress', value: `$${netRevenue.toLocaleString('es-CL')}`, href: '#ordenes' },
  ]

  return (
    <div className="min-h-screen bg-[#EBEBEB]">
      <div className="max-w-5xl mx-auto px-4 py-10 space-y-10">
        <div>
          <h1 className="text-xl font-light tracking-widest uppercase mb-6">Panel de administración</h1>
          <AdminNav active="/admin" />
        </div>

        {/* Métricas */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          {stats.map(({ label, value, href }) => {
            const card = (
              <div className="bg-white p-5 h-full hover:bg-gray-50 transition">
                <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-1">{label}</p>
                <p className="text-xl font-light">{value}</p>
              </div>
            )
            return href ? (
              <Link key={label} href={href} className="block">
                {card}
              </Link>
            ) : (
              <div key={label}>{card}</div>
            )
          })}
        </div>

        {/* Ventas pagadas sin etiqueta (modo manual) */}
        {pendingLabels.length > 0 && (
          <section>
            <h2 className="text-[10px] tracking-widest uppercase text-red-500 mb-4">
              Ventas pagadas sin etiqueta ({pendingLabels.length})
            </h2>
            <div className="space-y-3">
              {pendingLabels.map(order => (
                <Link
                  key={order.id}
                  href={`/admin/orders/${order.id}`}
                  className="block bg-white p-4 hover:bg-gray-50 transition"
                >
                  <p className="text-sm font-medium truncate">{order.listing?.title ?? 'Prenda eliminada'}</p>
                  <p className="text-xs text-gray-400">
                    Vendedora: {order.seller?.name ?? '—'} ·{' '}
                    {order.label_requested_at
                      ? <span className="text-red-500">La vendedora la pidió el {new Date(order.label_requested_at).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
                      : <>Pagada el {order.paid_at && fechaCorta(order.paid_at)} · la vendedora aún no la pide</>}
                    {order.paid_at && <> · despachar antes del {fechaCorta(shipDeadline(order.paid_at))}</>}
                  </p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Envíos atrasados */}
        {overdue.length > 0 && (
          <section id="atrasados">
            <h2 className="text-[10px] tracking-widest uppercase text-red-500 mb-4">
              Envíos atrasados — más de {OVERDUE_SHIP_DAYS} días sin despachar ({overdue.length})
            </h2>
            <div className="space-y-3">
              {overdue.map(order => (
                <div key={order.id} className="bg-white p-4 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{order.listing?.title ?? 'Prenda eliminada'}</p>
                    <p className="text-xs text-gray-400">
                      Vendedora: {order.seller?.name ?? '—'} · Pagado el{' '}
                      {order.paid_at && new Date(order.paid_at).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short' })}
                    </p>
                    <p className="text-sm font-semibold mt-0.5">${(order.amount + order.shipping_cost).toLocaleString('es-CL')}</p>
                  </div>
                  <RefundOrderButton orderId={order.id} />
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Órdenes */}
        <section id="ordenes">
          <h2 className="text-[10px] tracking-widest uppercase text-gray-400 mb-4">
            Órdenes recientes ({allOrders.length})
          </h2>

          {allOrders.length === 0 ? (
            <div className="bg-white p-10 text-center">
              <p className="text-sm text-gray-400">Todavía no hay órdenes.</p>
            </div>
          ) : (
            <div className="bg-white overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 text-[10px] tracking-widest uppercase text-gray-400">
                    <th className="text-left px-4 py-3">Prenda</th>
                    <th className="text-left px-4 py-3">Compradora</th>
                    <th className="text-left px-4 py-3">Vendedora</th>
                    <th className="text-right px-4 py-3">Monto</th>
                    <th className="text-right px-4 py-3">Comisión</th>
                    <th className="text-left px-4 py-3">Estado</th>
                    <th className="text-left px-4 py-3">Fecha</th>
                    <th className="text-left px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {allOrders.map(order => {
                    const status = ORDER_STATUS_CONFIG[order.status] ?? { label: order.status, color: 'bg-gray-100 text-gray-500' }
                    const progress = orderProgress(order)
                    return (
                      <tr key={order.id} className="border-b border-gray-50 last:border-0">
                        <td className="px-4 py-3 truncate max-w-[160px]">{order.listing?.title ?? 'Prenda eliminada'}</td>
                        <td className="px-4 py-3 text-gray-500">{order.buyer?.name ?? '—'}</td>
                        <td className="px-4 py-3 text-gray-500">{order.seller?.name ?? '—'}</td>
                        <td className="px-4 py-3 text-right font-medium">${(order.amount + order.shipping_cost).toLocaleString('es-CL')}</td>
                        <td className="px-4 py-3 text-right text-gray-500">${order.commission.toLocaleString('es-CL')}</td>
                        <td className="px-4 py-3">
                          {progress ? (
                            <div className="min-w-[220px]">
                              <div className="flex gap-1 mb-1">
                                {PROGRESS_STEPS.map((s, i) => (
                                  <div key={s} title={s}
                                    className={`h-1.5 flex-1 rounded-full ${i <= progress.step ? 'bg-[#7fab87]' : 'bg-gray-200'}`} />
                                ))}
                              </div>
                              <p className="text-[10px] tracking-widest uppercase text-[#5a7a55]">
                                {PROGRESS_STEPS[progress.step]}
                              </p>
                              <p className={`text-[11px] leading-tight ${progress.alert ? 'text-red-500 font-medium' : 'text-gray-400'}`}>
                                {progress.detail}
                              </p>
                            </div>
                          ) : (
                            <span className={`text-[9px] tracking-widest uppercase px-2 py-0.5 whitespace-nowrap ${status.color}`}>
                              {status.label}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-gray-400 text-xs whitespace-nowrap">
                          {new Date(order.created_at).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short' })}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <Link href={`/admin/orders/${order.id}`} className="text-[10px] tracking-widest uppercase text-[#7fab87] hover:underline">
                            Ver detalle
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
