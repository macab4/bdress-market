import { createAdminClient } from '@/lib/supabase/admin'
import {
  sendEmail, emailLayout, sendInternationalOrderReceivedEmail, sendInternationalAdminActionNeededEmail,
  sendOrderRefundedEmail,
} from '@/lib/email'
import { PROCESSING_FEE_PCT, PROCESSING_FEE_FIXED, shipDeadline } from '@/lib/catalog'
import { recordSaleReversal, recordPurchaseRefund, recordPromoPurchaseRefund, sendWalletAlertEmail } from '@/lib/wallet'

const MP_ACCESS_TOKEN = process.env.MERCADOPAGO_ACCESS_TOKEN!

type AdminClient = ReturnType<typeof createAdminClient>

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL!

// Mensaje automático dentro del chat compradora-vendedora de esta prenda —
// mete el historial de la orden (comprado, plazo de envío, despachado,
// recibido) directo en la conversación en vez de vivir aparte en "mis
// compras"/"mis ventas" (inspirado en cómo lo hace Vinted). is_system=true
// (migración 20260901000000) hace que el chat lo renderice como banner
// centrado, no como burbuja de una persona — por eso da lo mismo bastante
// arbitrariamente cuál de las dos es sender/receiver acá, ninguna se
// muestra como remitente real.
export async function sendSystemMessage(admin: AdminClient, args: {
  listingId: string; buyerId: string; sellerId: string; content: string
}): Promise<void> {
  const { error } = await admin.from('messages').insert({
    listing_id: args.listingId,
    sender_id: args.sellerId,
    receiver_id: args.buyerId,
    content: args.content,
    is_system: true,
  })
  if (error) console.error('Error al enviar mensaje de sistema:', error.message)
}

// Todo lo que pasa la PRIMERA vez que una orden queda pagada — marcar la
// prenda vendida, arrancar el carril internacional si corresponde, y
// mandar los 3 emails (compradora/vendedora/admin). Extraído tal cual
// (sin reescribir el HTML ni la lógica) del webhook de Mercado Pago
// (payment/confirm/route.ts), porque el camino "100% pagado con saldo"
// (payment/create/route.ts, fase 3) necesita hacer exactamente lo mismo
// sin pasar por Mercado Pago.
export async function finalizeOrderPaid(admin: AdminClient, order: {
  orderId: string
  listingId: string
  buyerId: string
  sellerId: string
  amount: number
  commission: number
  processingFee: number
  shippingCost: number
}): Promise<void> {
  const [
    { data: listing, error: listingError },
    { data: buyer, error: buyerError },
    { data: seller, error: sellerError },
  ] = await Promise.all([
    admin.from('listings').update({ status: 'sold' }).eq('id', order.listingId)
      .select('title, source_type, international_lead_time_min_days, international_lead_time_max_days').single(),
    admin.from('profiles').select('email, name').eq('id', order.buyerId).single(),
    admin.from('profiles').select('email, name').eq('id', order.sellerId).single(),
  ])
  if (listingError) console.error(`finalizeOrderPaid(${order.orderId}): error al marcar la prenda vendida:`, listingError.message)
  if (buyerError) console.error(`finalizeOrderPaid(${order.orderId}): error al leer perfil de compradora:`, buyerError.message)
  if (sellerError) console.error(`finalizeOrderPaid(${order.orderId}): error al leer perfil de vendedora:`, sellerError.message)

  // Alerta en la campanita para la vendedora — hasta ahora solo se enteraba
  // por correo, y si ese correo no llegaba (bug intermitente de Supabase
  // Auth visto en otros casos) no había ninguna otra señal dentro del sitio
  // de que tenía una venta nueva.
  const { error: notificationError } = await admin.from('notifications').insert({
    user_id: order.sellerId, type: 'sale_paid', actor_id: order.buyerId, listing_id: order.listingId,
  })
  if (notificationError) console.error(`finalizeOrderPaid(${order.orderId}): error al crear notificación sale_paid:`, notificationError.message)

  const listingTitle = listing?.title ?? 'tu prenda'
  // "amount" (prenda + Protección Bdress) es la base de la comisión y del
  // pago a la vendedora — no incluye el envío a propósito, porque ese
  // dinero no le corresponde a Bdress ni a la vendedora, va al courier.
  // Pero a la compradora sí se le cobra el envío como línea aparte (ver
  // payment/create), así que el total que le mostramos acá tiene que
  // sumarlo o no coincide con lo que realmente pagó.
  const totalPaidFmt = `$${(order.amount + (order.shippingCost ?? 0)).toLocaleString('es-CL')}`
  const sellerNetFmt = `$${(order.amount - order.commission - order.processingFee).toLocaleString('es-CL')}`
  const isInternational = listing?.source_type === 'international_on_demand'

  if (isInternational) {
    // Carril de estado internacional, separado de orders.status — arranca
    // en validación manual (ver sección 9 del encargo: "generar una tarea
    // administrativa urgente" en vez de despachar directo).
    await admin.from('orders').update({ international_status: 'awaiting_source_verification' }).eq('id', order.orderId)
    await admin.from('order_status_history').insert({
      order_id: order.orderId,
      previous_status: null,
      new_status: 'awaiting_source_verification',
      changed_by: null,
      public_note: 'Recibimos tu compra. Estamos procesando tu pedido.',
    })
    await admin.from('international_events').insert({
      event_type: 'international_order_paid',
      listing_id: order.listingId,
      order_id: order.orderId,
      user_id: order.buyerId,
    })

    if (buyer?.email) {
      await sendInternationalOrderReceivedEmail({
        to: buyer.email,
        name: buyer.name,
        listingTitle,
        minDays: listing?.international_lead_time_min_days,
        maxDays: listing?.international_lead_time_max_days,
      })
    }

    if (process.env.ADMIN_EMAIL) {
      await sendInternationalAdminActionNeededEmail({
        to: process.env.ADMIN_EMAIL,
        orderId: order.orderId,
        listingTitle,
        amountFmt: totalPaidFmt,
        buyerName: buyer?.name ?? buyer?.email ?? 'sin datos',
      })
    }
  } else {
    if (buyer?.email) {
      await sendEmail({
        to: buyer.email,
        subject: `Confirmamos tu compra — ${listingTitle}`,
        html: emailLayout('Compra confirmada', `
          <p style="font-size: 14px; color: #444; line-height: 1.6;">
            Hola ${buyer.name ?? ''}, confirmamos tu pago de <strong>${totalPaidFmt}</strong> por <strong>${listingTitle}</strong>.
            La vendedora tiene 5 días hábiles para despacharla — te avisamos apenas la envíe.
          </p>
          <p style="font-size: 13px; color: #888; line-height: 1.6;">
            Si no la despacha a tiempo, cancelamos la compra y te reembolsamos el pago completo.
            Bdress retiene el dinero hasta que confirmes que la recibiste — tu compra está protegida.
          </p>
          <p style="text-align: center; margin-top: 24px;">
            <a href="${SITE_URL}/dashboard/purchases" style="display: inline-block; background: #000; color: #fff; text-decoration: none; padding: 12px 24px; font-size: 11px; letter-spacing: 2px; text-transform: uppercase;">
              Ver mi compra
            </a>
          </p>
        `),
      })
    }

    if (seller?.email) {
      await sendEmail({
        to: seller.email,
        subject: `¡Vendiste! — ${listingTitle}`,
        html: emailLayout('Nueva venta', `
          <p style="font-size: 14px; color: #444; line-height: 1.6;">
            Hola ${seller.name ?? ''}, ¡vendiste <strong>${listingTitle}</strong>! Vas a recibir <strong>${sellerNetFmt}</strong>.
            Tienes 5 días hábiles para despacharla.
          </p>
          <p style="font-size: 13px; color: #888; line-height: 1.6;">
            Publicar y vender en Bdress Market es gratis — no te cobramos comisión. Al monto de tu prenda solo se
            le descuenta el costo de procesamiento del pago (${Math.round(PROCESSING_FEE_PCT * 100)}% + $${PROCESSING_FEE_FIXED}).
          </p>
          <p style="font-size: 13px; color: #888; line-height: 1.6;">
            Ve a <strong>Mis ventas</strong> y genera la etiqueta de envío — te la mandamos por correo lista para imprimir.
          </p>
          <p style="font-size: 12px; color: #a33; line-height: 1.6; background: #fdf3f3; padding: 10px 14px; margin-top: 8px;">
            Importante: si no despachas dentro de esos 5 días hábiles, la venta se cancela automáticamente, se
            reembolsa a la compradora y tu prenda queda pausada con una calificación de 1 estrella.
          </p>
          <p style="text-align: center; margin-top: 24px;">
            <a href="${SITE_URL}/dashboard/sales" style="display: inline-block; background: #000; color: #fff; text-decoration: none; padding: 12px 24px; font-size: 11px; letter-spacing: 2px; text-transform: uppercase;">
              Ir a Mis ventas
            </a>
          </p>
        `),
      })
    }

    if (process.env.ADMIN_EMAIL) {
      await sendEmail({
        to: process.env.ADMIN_EMAIL,
        subject: `Nueva compra pagada — ${listingTitle}`,
        html: emailLayout('Nueva compra pagada', `
          <p style="font-size: 14px; color: #444; line-height: 1.6;">
            Se pagó la orden <strong>${order.orderId}</strong> por <strong>${listingTitle}</strong> (${totalPaidFmt}).
            Compradora: ${buyer?.name ?? buyer?.email ?? 'sin datos'}. Vendedora: ${seller?.name ?? seller?.email ?? 'sin datos'}.
          </p>
          <p style="text-align: center; margin-top: 24px;">
            <a href="${SITE_URL}/admin/orders/${order.orderId}" style="display: inline-block; background: #000; color: #fff; text-decoration: none; padding: 12px 24px; font-size: 11px; letter-spacing: 2px; text-transform: uppercase;">
              Hacer la etiqueta
            </a>
          </p>
        `),
      })
    }

    const deadlineFmt = shipDeadline(new Date().toISOString()).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'long' })
    await sendSystemMessage(admin, {
      listingId: order.listingId, buyerId: order.buyerId, sellerId: order.sellerId,
      content: `¡Compra confirmada! 🎉 ${seller?.name ?? 'La vendedora'} tiene hasta el ${deadlineFmt} para despachar tu pedido.`,
    })
  }
}

// Reembolso real: Mercado Pago (si hubo) + reverso del saldo pendiente de
// la vendedora + devolución del saldo B-Dress que la compradora haya
// aplicado + avisos por correo a ambas. Usada tanto por el reembolso
// instantáneo (admin/orders/[id]/resolve, para cuando no hay nada físico
// que devolver) como por el reembolso con devolución (mark-return-received,
// una vez que la prenda ya volvió a manos de la vendedora) — es la MISMA
// operación de dinero, solo cambia qué la dispara.
export async function executeOrderRefund(admin: AdminClient, order: {
  orderId: string; listingId: string; buyerId: string; sellerId: string
  paymentRef: string | null; walletAmountApplied: number; walletTransactionId: string | null
  promoAmountApplied?: number; promoTransactionId?: string | null
}, opts: {
  createdBy: string | null; reversalDescription: string; walletRefundReason: string; returnReceivedAt?: string
  // Solo para cuando el reembolso pasa por culpa de la vendedora (canceló
  // antes de despachar, o dejó vencer el plazo sin despachar) — deja una
  // review automática de 1 estrella y PAUSA la prenda en vez de reactivarla
  // (fuerza a la vendedora a reactivarla a propósito). Nunca se pasa desde
  // admin/orders/[id]/resolve ni mark-return-received: esos son reembolsos
  // por disputa/devolución, no necesariamente culpa de la vendedora.
  sellerAtFault?: { reviewComment: string }
}): Promise<{ ok: true } | { ok: false; error: string }> {
  if (order.paymentRef) {
    const refundRes = await fetch(`https://api.mercadopago.com/v1/payments/${order.paymentRef}/refunds`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${MP_ACCESS_TOKEN}`,
        'X-Idempotency-Key': crypto.randomUUID(),
      },
    })
    if (!refundRes.ok) {
      const errBody = await refundRes.json().catch(() => ({}))
      // El mensaje crudo de la API de Mercado Pago (a veces texto genérico
      // de su portal de desarrolladores, nada útil para la vendedora) no
      // debe llegar nunca a la UI — se loguea para diagnóstico y se muestra
      // un mensaje fijo en español.
      console.error(`executeOrderRefund(${order.orderId}): error de Mercado Pago al reembolsar:`, JSON.stringify(errBody))
      return { ok: false, error: 'No pudimos procesar el reembolso automático en Mercado Pago. Contacta a soporte.' }
    }
  }

  await admin.from('orders').update({
    status: 'cancelled',
    ...(opts.returnReceivedAt ? { return_received_at: opts.returnReceivedAt } : {}),
  }).eq('id', order.orderId)
  await admin.from('listings').update({ status: opts.sellerAtFault ? 'paused' : 'active' }).eq('id', order.listingId)

  const reversal = await recordSaleReversal(admin, order.orderId, {
    description: opts.reversalDescription,
    createdBy: opts.createdBy,
  })
  if (!reversal.ok) await sendWalletAlertEmail({ orderId: order.orderId, reason: reversal.error })

  if (order.walletAmountApplied > 0) {
    const purchaseRefund = await recordPurchaseRefund(admin, {
      orderId: order.orderId, userId: order.buyerId, amount: order.walletAmountApplied,
      reason: opts.walletRefundReason, holdTransactionId: order.walletTransactionId, createdBy: opts.createdBy,
    })
    if (!purchaseRefund.ok) await sendWalletAlertEmail({ orderId: order.orderId, reason: purchaseRefund.error })
  }

  // El Crédito B-Dress vuelve SIEMPRE como Crédito B-Dress, nunca como
  // saldo transferible — recordPromoPurchaseRefund escribe a promo_delta,
  // no a available_delta, por construcción (ver sección 13 del encargo de
  // referidos: un refund jamás puede convertir promocional en real).
  if ((order.promoAmountApplied ?? 0) > 0) {
    const promoRefund = await recordPromoPurchaseRefund(admin, {
      orderId: order.orderId, userId: order.buyerId, amount: order.promoAmountApplied!,
      reason: opts.walletRefundReason, holdTransactionId: order.promoTransactionId, createdBy: opts.createdBy,
    })
    if (!promoRefund.ok) await sendWalletAlertEmail({ orderId: order.orderId, reason: promoRefund.error })
  }

  const [{ data: listing }, { data: buyer }, { data: seller }] = await Promise.all([
    admin.from('listings').select('title').eq('id', order.listingId).single(),
    admin.from('profiles').select('email, name').eq('id', order.buyerId).single(),
    admin.from('profiles').select('email, name').eq('id', order.sellerId).single(),
  ])
  const listingTitle = listing?.title ?? 'esta prenda'

  if (opts.sellerAtFault) {
    const { error: reviewError } = await admin.from('reviews').insert({
      reviewer_id: order.buyerId, reviewed_id: order.sellerId, order_id: order.orderId,
      rating: 1, comment: opts.sellerAtFault.reviewComment,
    })
    if (reviewError) {
      console.error(`executeOrderRefund(${order.orderId}): error al crear review automática de 1 estrella:`, reviewError.message)
    }
  }

  await Promise.all([
    buyer?.email
      ? sendOrderRefundedEmail({ to: buyer.email, name: buyer.name, listingTitle, role: 'buyer' })
      : Promise.resolve(),
    seller?.email
      ? sendOrderRefundedEmail({ to: seller.email, name: seller.name, listingTitle, role: 'seller' })
      : Promise.resolve(),
  ])

  return { ok: true }
}
