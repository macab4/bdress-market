import { notFound } from 'next/navigation'
import Link from 'next/link'
import Image from 'next/image'
import { createAdminClient } from '@/lib/supabase/admin'
import { requireAdminUser } from '@/lib/admin-auth'
import { WalletTransaction, Withdrawal, WithdrawalStatus } from '@/types'
import AdminNav from '@/components/admin/AdminNav'
import { accountTypeLabel } from '@/lib/bankAccounts'
import AdminWithdrawalActions from '@/components/admin/AdminWithdrawalActions'
import { WALLET_TRANSACTION_TYPE_LABELS } from '@/lib/wallet'

type OriginTx = Pick<WalletTransaction, 'id' | 'type' | 'available_delta' | 'order_id' | 'description' | 'idempotency_key' | 'created_at'> & {
  listing: { title: string; photos: string[] } | null
  order: { amount: number; buyer: { name: string } | null } | null
}

const STATUS_LABELS: Record<WithdrawalStatus, string> = {
  pending: 'Pendiente',
  processing: 'Procesando',
  completed: 'Transferido',
  rejected: 'Rechazado',
}

function formatCLP(n: number) {
  return `$${n.toLocaleString('es-CL')}`
}

function formatDate(iso: string | null) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default async function AdminWithdrawalDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  await requireAdminUser()
  const { id } = await params
  const admin = createAdminClient()

  const { data: withdrawal } = await admin
    .from('withdrawals')
    .select('*, user:profiles!withdrawals_user_id_fkey(name, email), admin:profiles!withdrawals_admin_id_fkey(name)')
    .eq('id', id)
    .single() as unknown as { data: (Withdrawal & { admin: { name: string } | null }) | null }

  if (!withdrawal) notFound()

  // Origen del saldo: todos los movimientos del disponible de la usuaria
  // hasta el withdrawal_hold de ESTE retiro (inclusive), para que la admin
  // vea qué ventas lo financiaron antes de transferir. Lo "nuevo" es lo que
  // entró después del retiro anterior; lo más viejo queda colapsado.
  const { data: txs } = await admin
    .from('wallet_transactions')
    .select('id, type, available_delta, order_id, description, idempotency_key, created_at, listing:listings(title, photos), order:orders!wallet_transactions_order_id_fkey(amount, buyer:profiles!orders_buyer_id_fkey(name))')
    .eq('user_id', withdrawal.user_id)
    .neq('available_delta', 0)
    .order('created_at', { ascending: true }) as unknown as { data: OriginTx[] | null }

  const all = txs ?? []
  const holdIdx = all.findIndex(t => t.idempotency_key === `withdrawal_hold:${withdrawal.id}`)
  const upToHold = holdIdx === -1 ? all : all.slice(0, holdIdx)
  const withBalance = upToHold.reduce<(OriginTx & { balance: number })[]>(
    (acc, t) => [...acc, { ...t, balance: (acc.at(-1)?.balance ?? 0) + t.available_delta }], [])
  const prevHoldIdx = withBalance.findLastIndex(t => t.type === 'withdrawal_hold')
  const older = withBalance.slice(0, prevHoldIdx + 1)
  const recent = withBalance.slice(prevHoldIdx + 1)
  const balanceBefore = withBalance.at(-1)?.balance ?? 0

  return (
    <div className="min-h-screen bg-[#EBEBEB]">
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div>
          <h1 className="text-xl font-light tracking-widest uppercase mb-6">Panel de administración</h1>
          <AdminNav active="/admin/wallet" />
        </div>

        <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-4">
          <Link href="/admin/wallet/withdrawals" className="hover:text-black">Retiros</Link> · {withdrawal.id}
        </p>

        <div className="bg-white p-5 mb-6">
          <div className="flex items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-[10px] tracking-widest uppercase text-gray-400">{withdrawal.user?.name} · {withdrawal.user?.email}</p>
              <p className="text-2xl font-light mt-1">{formatCLP(withdrawal.amount)}</p>
            </div>
            <span className="text-[9px] tracking-widest uppercase px-2 py-1 bg-gray-100 text-gray-600 whitespace-nowrap">
              {STATUS_LABELS[withdrawal.status]}
            </span>
          </div>

          {/* Único lugar donde se muestra el número de cuenta completo —
              la admin lo necesita para hacer la transferencia manual. */}
          <div className="bg-gray-50 p-3 text-xs text-gray-600 space-y-0.5 mb-4">
            <p><span className="text-gray-400">Banco:</span> {withdrawal.bank}</p>
            <p><span className="text-gray-400">Tipo:</span> {accountTypeLabel(withdrawal.account_type)}</p>
            <p><span className="text-gray-400">N.º de cuenta:</span> <span className="font-mono">{withdrawal.account_number}</span></p>
            <p><span className="text-gray-400">RUT titular:</span> {withdrawal.holder_rut}</p>
            <p><span className="text-gray-400">Nombre titular:</span> {withdrawal.holder_name}</p>
            {withdrawal.holder_email && <p><span className="text-gray-400">Email:</span> {withdrawal.holder_email}</p>}
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-gray-500">
            <p>Solicitado: {formatDate(withdrawal.requested_at)}</p>
            <p>Procesado: {formatDate(withdrawal.processed_at)}</p>
            {withdrawal.admin && <p>Admin: {withdrawal.admin.name}</p>}
            {withdrawal.operation_number && <p>N.º operación: {withdrawal.operation_number}</p>}
          </div>
          {withdrawal.internal_note && (
            <p className="text-xs text-gray-500 mt-3 border-t border-gray-100 pt-3">Nota: {withdrawal.internal_note}</p>
          )}
        </div>

        <div className="bg-white p-5 mb-6">
          <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-1">¿De dónde viene este saldo?</p>
          <p className="text-xs text-gray-500 mb-4">
            Saldo disponible al pedir el retiro: <span className="text-black">{formatCLP(balanceBefore)}</span>
            {balanceBefore < withdrawal.amount && <span className="text-red-600"> — menor que el monto pedido, revisar</span>}
          </p>

          {recent.length > 0 ? (
            <OriginList rows={recent} />
          ) : (
            <p className="text-xs text-gray-400">Sin movimientos nuevos desde el retiro anterior.</p>
          )}

          {older.length > 0 && (
            <details className="mt-4 border-t border-gray-100 pt-3">
              <summary className="text-[10px] tracking-widest uppercase text-gray-400 cursor-pointer hover:text-black">
                Movimientos anteriores ({older.length})
              </summary>
              <div className="mt-3"><OriginList rows={older} /></div>
            </details>
          )}
        </div>

        {(withdrawal.status === 'pending' || withdrawal.status === 'processing') && (
          <AdminWithdrawalActions withdrawalId={withdrawal.id} status={withdrawal.status} />
        )}
      </div>
    </div>
  )
}

function OriginList({ rows }: { rows: (OriginTx & { balance: number })[] }) {
  return (
    <ul className="divide-y divide-gray-50">
      {rows.map(t => (
        <li key={t.id} className="flex items-center gap-3 py-2.5 text-xs">
          <div className="relative w-10 h-12 bg-gray-100 shrink-0 overflow-hidden">
            {t.listing?.photos?.[0] && (
              <Image src={t.listing.photos[0]} alt={t.listing.title} fill className="object-cover" sizes="40px" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="truncate">{t.listing?.title ?? t.description ?? WALLET_TRANSACTION_TYPE_LABELS[t.type]}</p>
            <p className="text-[10px] text-gray-400 truncate">
              {WALLET_TRANSACTION_TYPE_LABELS[t.type]} · {formatDate(t.created_at)}
              {t.order?.buyer?.name && <> · compró {t.order.buyer.name}</>}
              {t.order && <> · venta {formatCLP(t.order.amount)}</>}
            </p>
            {t.order_id && (
              <Link href={`/admin/orders/${t.order_id}`} className="text-[10px] tracking-widest uppercase text-[#7fab87] hover:underline">
                Ver orden
              </Link>
            )}
          </div>
          <div className="text-right tabular-nums shrink-0">
            <p className={t.available_delta > 0 ? 'text-[#5a7a55]' : 'text-gray-500'}>
              {t.available_delta > 0 ? '+' : '−'}{formatCLP(Math.abs(t.available_delta))}
            </p>
            <p className="text-[10px] text-gray-400">saldo {formatCLP(t.balance)}</p>
          </div>
        </li>
      ))}
    </ul>
  )
}
