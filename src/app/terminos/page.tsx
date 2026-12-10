import Link from 'next/link'
import SellerPriceCalculator from '@/components/SellerPriceCalculator'
import {
  sellerPayout, paymentProcessingFee, buyerProtectionFee,
  PROCESSING_FEE_PCT, PROCESSING_FEE_FIXED, COMMISSION_PCT,
  OFFER_MIN_PCT, OFFER_MAX_ROUNDS, OFFER_EXPIRY_HOURS, OFFER_ACCEPTED_HOLD_HOURS,
  REFERRAL_REWARD_AMOUNT, REFERRAL_MONTHLY_LIMIT, GIFTCARD_REDEMPTION_BONUS_PCT,
  BOOST_PRICE, BOOST_DURATION_DAYS, MIN_WITHDRAWAL_AMOUNT,
} from '@/lib/catalog'
import {
  INTERNATIONAL_MODE_NAME, INTERNATIONAL_AVAILABILITY_MESSAGE, internationalDeliveryEstimateMessage,
  INTERNATIONAL_HOW_IT_WORKS_STEPS, INTERNATIONAL_HOW_IT_WORKS_CLOSING, INTERNATIONAL_AVAILABILITY_WARNING,
  INTERNATIONAL_TAXES_INCLUDED_MESSAGE, internationalDelayMessage,
} from '@/lib/international/content'

const EXAMPLE_PRICE = 100000

const SECTIONS = [
  { id: 'que-es', label: 'Qué es Bdress Market' },
  { id: 'naturaleza', label: 'Cómo administramos tu pago' },
  { id: 'comprar', label: 'Cómo comprar' },
  { id: 'ofertas', label: 'Ofertas y negociación' },
  { id: 'vender', label: 'Cómo vender' },
  { id: 'envios', label: 'Envíos' },
  { id: 'internacional', label: 'Envío internacional' },
  { id: 'pagos', label: 'Pagos y comisión' },
  { id: 'referidos', label: 'Invita a una amiga' },
  { id: 'mensajes', label: 'Mensajería' },
  { id: 'seguridad', label: 'Seguridad y estafas' },
  { id: 'disputas', label: 'Devoluciones y disputas' },
  { id: 'cuentas', label: 'Cuentas y conducta' },
  { id: 'legal', label: 'Responsabilidad y privacidad' },
  { id: 'contacto', label: 'Contacto' },
]

export default function TerminosPage() {
  return (
    <div className="min-h-screen bg-[#EBEBEB]">
      <div className="max-w-2xl mx-auto px-4 py-12">
        <p className="text-xs tracking-[6px] uppercase text-[#7fab87] mb-3">Bdress Market</p>
        <h1 className="text-2xl font-light tracking-widest uppercase mb-2">Términos y condiciones</h1>
        <p className="text-xs text-gray-400 mb-8">Última actualización: 12 de octubre de 2026</p>

        {/* Menú */}
        <nav className="bg-white p-5 mb-6">
          <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-3">En esta página</p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2">
            {SECTIONS.map(s => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="text-sm text-gray-600 hover:text-black underline underline-offset-2">
                  {s.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="space-y-6 text-sm text-gray-600 leading-relaxed">
          <section id="que-es" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Qué es Bdress Market</h2>
            <p>
              Bdress Market es una plataforma donde personas de la comunidad Bdress pueden comprar y vender prendas
              de segunda mano entre ellas. Nosotras facilitamos el pago, el cálculo del envío y la resolución de
              problemas, pero cada prenda pertenece y es publicada directamente por la persona que la vende.
            </p>
          </section>

          <section id="naturaleza" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Cómo administramos tu pago</h2>
            <p className="mb-2">
              Bdress Market es un intermediario tecnológico: no es dueña de las prendas que se publican ni es parte
              vendedora en la transacción. Al aceptar estos Términos, la vendedora nos da un mandato para, por su
              cuenta y a su nombre: publicar la prenda, cobrarle a la compradora a través de Mercado Pago, retener
              el precio de la prenda durante el período de confirmación, descontar el costo de procesamiento del
              pago, y abonarle el resto a su Saldo B-Dress una vez liberada la venta.
            </p>
            <p>
              El dinero que recaudamos por una venta no es un ingreso propio de Bdress Market — es dinero que
              administramos por cuenta de la vendedora hasta que se libera a su saldo o se reembolsa a la
              compradora. Solo la Protección BDress (la comisión que paga la compradora) es ingreso de Bdress
              Market.
            </p>
          </section>

          <section id="comprar" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Cómo comprar</h2>
            <ol className="list-decimal list-inside space-y-2">
              <li>Explora las prendas disponibles y filtra por categoría, talla, estado o precio, y ordena los resultados de más recientes a más antiguas o por precio.</li>
              <li>Al entrar a una prenda que te interese, haz clic en «Comprar» e ingresa tu dirección de despacho (comuna, calle, número y depto/casa si corresponde).</li>
              <li>Antes de pagar vas a ver el precio de la prenda, la Protección BDress y el costo real de envío — se cotiza al momento según tu comuna y la de la vendedora — con el total bien claro.</li>
              <li>El pago se realiza a través de Mercado Pago (tarjetas de crédito, débito y otros medios habilitados).</li>
              <li>Una vez confirmado el pago, la vendedora recibe aviso para despachar tu prenda dentro de los próximos días.</li>
              <li>Puedes seguir el estado de tu compra en «Mis compras»: pagada → despachada → confirmada → completada.</li>
              <li>
                También puedes agregar prendas de distintas vendedoras a tu <strong>carrito</strong> y pagarlas todas
                juntas en un solo pago — cada vendedora sigue despachando su propio paquete por separado, con su
                propio costo de envío, y cada prenda queda como una venta independiente para todos los efectos
                (despacho, disputas, reseñas).
              </li>
              <li>
                Cuando te llegue la prenda, confirma la recepción desde «Mis compras». Desde ese momento tienes{' '}
                <strong>2 días</strong> para reportar un problema antes de que el pago se libere a la vendedora. Si
                no confirmas nada, asumimos que todo llegó bien: la compra se marca como completada
                automáticamente a los <strong>7 días</strong> desde el despacho. Una vez completada, puedes
                dejarle una reseña a la vendedora.
              </li>
            </ol>
          </section>

          <section id="ofertas" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Ofertas y negociación</h2>
            <p className="mb-2">
              Si un precio te parece un poco alto, puedes hacerle una oferta a la vendedora en vez de pagar el
              precio publicado. Ella puede aceptarla, rechazarla o hacerte una contraoferta, y desde ahí pueden
              seguir negociando hasta llegar a un acuerdo — hasta un máximo de <strong>{OFFER_MAX_ROUNDS} rondas</strong> por
              conversación.
            </p>
            <p className="mb-2">
              La oferta mínima que se puede proponer es un <strong>{Math.round(OFFER_MIN_PCT * 100)}%</strong> del
              precio publicado. Si la otra parte no responde dentro de <strong>{OFFER_EXPIRY_HOURS} horas</strong>, la
              oferta expira automáticamente.
            </p>
            <p>
              Cuando la vendedora acepta una oferta, se genera un precio especial solo para ti: tienes{' '}
              <strong>{OFFER_ACCEPTED_HOLD_HOURS} horas</strong> para completar la compra a ese precio pactado. El
              precio publicado de la prenda no cambia para el resto de las compradoras — solo tu compra se
              beneficia del acuerdo. La Protección BDress y el resto del desglose se recalculan sobre el precio
              pactado, no sobre el precio original.
            </p>
          </section>

          <section id="vender" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Cómo vender</h2>
            <ol className="list-decimal list-inside space-y-2">
              <li>Crea tu cuenta y completa tu perfil, incluyendo tu dirección de despacho (nombre, teléfono, dirección y comuna) — la vas a necesitar para generar etiquetas de envío.</li>
              <li>Publica tu prenda con fotos, título, descripción, categoría y subcategoría, talla, marca, estado (nuevo con etiquetas, nuevo sin etiquetas, muy bueno, bueno o satisfactorio), tamaño de envío y precio. Publicar es gratis y no te cobramos comisión por vender.</li>
              <li>
                Cuando alguien compra tu prenda, te avisamos por correo. Entra a «Mis ventas» y pide la etiqueta de
                envío: nuestro equipo la genera y te la manda lista para imprimir a tu correo (también queda
                disponible para descargar desde «Mis ventas»). Tienes <strong>5 días hábiles</strong> desde la
                compra para despachar tu prenda.
              </li>
              <li>Imprime la etiqueta, pégala en el paquete y llévalo a cualquier sucursal de Starken.</li>
              <li>
                Cuando la compradora confirma la recepción, esperamos <strong>2 días</strong> por si reporta un
                problema — si no lo hace, el pago se libera a tu favor. Si nunca confirma, asumimos que todo llegó
                bien y el pago se libera igual de forma automática a los <strong>7 días</strong> desde el despacho.
              </li>
            </ol>

            <p className="font-medium text-gray-800 mb-1 mt-4">Si no despachas a tiempo o cancelas una venta</p>
            <p>
              Si no despachas dentro de los 5 días hábiles, la venta se cancela automáticamente: se reembolsa el
              pago completo a la compradora, tu prenda queda pausada y recibe una calificación automática de{' '}
              <strong>1 estrella</strong> en tu perfil. Lo mismo pasa si tú misma cancelas una venta antes de
              despacharla desde «Mis ventas» (por ejemplo, porque la publicaste por error) — se reembolsa todo a la
              compradora, pero igual queda esa calificación de 1 estrella, así que resérvalo para cuando realmente
              no puedas cumplir con la venta.
            </p>

            <p className="font-medium text-gray-800 mb-1 mt-4">Modo vacaciones</p>
            <p>
              Si te vas de viaje o necesitas pausar tu tienda, activa el <strong>Modo vacaciones</strong> desde «Mis
              ventas» — pausa todas tus prendas de una sola vez, sin tener que hacerlo una por una. Mientras esté
              activo, tus prendas no aparecen en el catálogo ni se pueden comprar. Las ventas que ya tengas en curso
              siguen su proceso normal, y al desactivarlo tus prendas vuelven a verse exactamente como estaban antes.
            </p>

            <p className="font-medium text-gray-800 mb-1 mt-4">Destacar tu prenda</p>
            <p>
              Desde tu prenda puedes pagar <strong>${BOOST_PRICE.toLocaleString('es-CL')}</strong> para que aparezca en
              la fila &quot;Destacadas&quot; arriba del catálogo durante <strong>{BOOST_DURATION_DAYS} días</strong>, sin
              importar cómo la gente ordene o filtre. Es opcional y no afecta el 0% de comisión — es un pago aparte,
              vía Mercado Pago, para más visibilidad.
            </p>

            <p className="text-[10px] tracking-widest uppercase text-gray-400 mt-5 mb-2">Calcula cuánto vas a recibir</p>
            <SellerPriceCalculator />
          </section>

          <section id="envios" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Envíos</h2>
            <p className="mb-2">
              Todos los envíos de Bdress Market se realizan a través de Starken. El costo se calcula en tiempo
              real según la comuna de origen (vendedora) y destino (compradora), y lo paga la compradora — se suma
              al precio de la prenda al momento de pagar.
            </p>
            <p>
              La vendedora es responsable de despachar la prenda en la sucursal Starken dentro de los{' '}
              <strong>5 días hábiles</strong> siguientes a recibir el pago. Si no lo hace a tiempo, la venta se
              cancela automáticamente: se reembolsa el pago completo a la compradora y la vendedora recibe una
              calificación automática de 1 estrella.
            </p>
          </section>

          <section id="internacional" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">{INTERNATIONAL_MODE_NAME}</h2>
            <p className="mb-2">
              Algunos productos del catálogo cuentan con <strong>{INTERNATIONAL_MODE_NAME.toLowerCase()}</strong> gestionado
              por Bdress Market — se identifican con esa etiqueta en la tarjeta y la ficha del producto.
              {' '}{INTERNATIONAL_AVAILABILITY_MESSAGE}
            </p>
            <p className="mb-2">{internationalDeliveryEstimateMessage()}</p>
            <p className="mb-2 font-medium text-[#5a7a55]">{INTERNATIONAL_TAXES_INCLUDED_MESSAGE}</p>

            <p className="font-medium text-gray-800 mb-1 mt-4">Cómo funciona</p>
            <ol className="list-decimal list-inside space-y-1 mb-3">
              {INTERNATIONAL_HOW_IT_WORKS_STEPS.map((step, i) => <li key={i}>{step}</li>)}
            </ol>
            <p className="mb-3">{INTERNATIONAL_HOW_IT_WORKS_CLOSING}</p>

            <p className="font-medium text-gray-800 mb-1">En casos excepcionales</p>
            <p className="mb-2">{INTERNATIONAL_AVAILABILITY_WARNING}</p>

            <p className="font-medium text-gray-800 mb-1">Si el envío se demora</p>
            <p>{internationalDelayMessage()}</p>
          </section>

          <section id="pagos" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Pagos y comisión</h2>
            <p className="mb-4">
              Queremos que esto sea simple y transparente para las dos partes. Así funciona:
            </p>

            <p className="font-medium text-gray-800 mb-1">Si vendes</p>
            <p className="mb-4">
              Publicar es gratis y no te cobramos comisión por vender. Cuando se concreta una venta, solo se
              descuenta de tu pago el <strong>costo de procesamiento de la transacción</strong> ({Math.round(PROCESSING_FEE_PCT * 100)}% + ${PROCESSING_FEE_FIXED}), que
              es lo que cobra la pasarela de pago por procesar la compra — no es un cobro de Bdress.
            </p>

            <p className="font-medium text-gray-800 mb-1">Si compras</p>
            <p className="mb-4">
              Pagas el precio que fijó la vendedora más un <strong>{Math.round(COMMISSION_PCT * 100)}% de Protección BDress</strong>, ya con todo
              incluido. Esta tarifa te permite pagar de forma segura, incluye seguimiento de tu envío y soporte de
              nuestro equipo si algo sale mal — y siempre la vas a ver reflejada en el precio final antes de pagar,
              nunca como un cargo sorpresa en el último paso.
            </p>

            <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-2">Ejemplo con una prenda de ${EXAMPLE_PRICE.toLocaleString('es-CL')}</p>
            <div className="grid grid-cols-2 gap-4 mb-2">
              <div className="bg-gray-50 p-3">
                <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-2">Compradora paga</p>
                <div className="flex justify-between text-xs mb-1"><span>Precio del vestido</span><span>${EXAMPLE_PRICE.toLocaleString('es-CL')}</span></div>
                <div className="flex justify-between text-xs mb-1"><span>Protección BDress ({Math.round(COMMISSION_PCT * 100)}%)</span><span>${buyerProtectionFee(EXAMPLE_PRICE).toLocaleString('es-CL')}</span></div>
                <div className="flex justify-between text-xs font-medium text-[#5a7a55] border-t border-gray-200 pt-1 mt-1"><span>Total (+ envío)</span><span>${(EXAMPLE_PRICE + buyerProtectionFee(EXAMPLE_PRICE)).toLocaleString('es-CL')}</span></div>
              </div>
              <div className="bg-gray-50 p-3">
                <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-2">Vendedora recibe</p>
                <div className="flex justify-between text-xs mb-1"><span>Precio de venta</span><span>${EXAMPLE_PRICE.toLocaleString('es-CL')}</span></div>
                <div className="flex justify-between text-xs mb-1"><span>Procesamiento ({Math.round(PROCESSING_FEE_PCT * 100)}% + ${PROCESSING_FEE_FIXED})</span><span>− ${paymentProcessingFee(EXAMPLE_PRICE).toLocaleString('es-CL')}</span></div>
                <div className="flex justify-between text-xs font-medium text-gray-800 border-t border-gray-200 pt-1 mt-1"><span>Recibe</span><span>${sellerPayout(EXAMPLE_PRICE).toLocaleString('es-CL')}</span></div>
              </div>
            </div>
            <p className="text-[10px] text-gray-400">
              Todo se paga junto en un solo pago con Mercado Pago (tarjetas de crédito, débito y otros medios), y
              siempre mostramos el desglose completo antes de que confirmes tu compra.
            </p>

            <p className="font-medium text-gray-800 mb-1 mt-4">Retira tu saldo o canjéalo por Gift Card</p>
            <p className="mb-4">
              El Saldo B-Dress que acumulas por tus ventas lo puedes transferir a tu cuenta bancaria cuando quieras,
              desde <strong>${MIN_WITHDRAWAL_AMOUNT.toLocaleString('es-CL')}</strong> de saldo disponible. Si en
              cambio prefieres canjearlo como <strong>Gift Card</strong> para gastarlo dentro de Bdress Market, te
              acreditamos un <strong>{Math.round(GIFTCARD_REDEMPTION_BONUS_PCT * 100)}% extra</strong> sobre ese
              saldo. Hoy este canje lo procesamos manualmente a pedido tuyo — escríbenos y lo coordinamos.
            </p>

            <p className="font-medium text-gray-800 mb-1">Impuestos</p>
            <p className="text-xs text-gray-500">
              Vender tu ropa usada de forma ocasional entre privados generalmente no está afecto a IVA (artículo 2°
              del DL 825). Si vendes de forma habitual o como actividad comercial, es tu responsabilidad cumplir con
              las obligaciones tributarias que correspondan (inicio de actividades, boletas/facturas, declaración de
              impuestos) — Bdress Market no te asesora ni te representa ante el SII en esta materia.
            </p>
          </section>

          <section id="referidos" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Invita a una amiga</h2>
            <p className="mb-2">
              Desde «Invita a una amiga» (en tu perfil) puedes compartir tu link personal de invitación. Cuando una
              amiga se registra con tu link <strong>y publica su primera prenda</strong>, tú recibes{' '}
              <strong>${REFERRAL_REWARD_AMOUNT.toLocaleString('es-CL')} de Crédito B-Dress</strong>. Solo con
              registrarse no se activa el bono — tiene que llegar a publicar.
            </p>
            <p className="mb-2">
              El bono es para quien invita, no para la persona invitada. Puedes ganarlo con hasta{' '}
              <strong>{REFERRAL_MONTHLY_LIMIT} amigas por mes</strong>; si superas ese número, las invitaciones
              siguientes quedan calificadas y se acreditan apenas haya cupo el mes siguiente.
            </p>
            <p>
              El Crédito B-Dress es un saldo <strong>promocional</strong>: se aplica automáticamente como medio de
              pago la próxima vez que compres en la plataforma, pero no es dinero real — no se puede retirar ni
              transferir. Si una compra pagada con este crédito se reembolsa, el crédito vuelve a tu cuenta como
              Crédito B-Dress, nunca como saldo retirable.
            </p>
          </section>

          <section id="mensajes" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Mensajería</h2>
            <p className="mb-2">
              Puedes escribirle a la vendedora de una prenda para preguntarle algo antes de comprar — por ejemplo,
              una talla o un detalle que no se vea bien en las fotos. Cuando haces una oferta, se abre
              automáticamente una conversación con ella, donde queda visible el historial de la negociación además
              de los mensajes. La vendedora solo puede responderte a ti si tú le escribiste primero por esa prenda
              — no puede iniciar una conversación con cualquier persona.
            </p>
            <p className="mb-2">
              <strong>No está permitido usar el chat para compartir teléfonos, correos, direcciones, usuarios de
              redes sociales, ni para coordinar un pago o una venta fuera de Bdress Market.</strong> No hace falta
              hacerlo: la dirección de envío se entrega directamente en el checkout y el pago se procesa de forma
              segura por Mercado Pago, así que cualquier intento de cerrar la compra por fuera pierde la Protección
              BDress para ambas partes — sin garantía de reembolso ni de resolución de disputas.
            </p>
            <p>
              Para hacer cumplir esto, filtramos automáticamente los mensajes que parecen contener este tipo de
              información y bloqueamos su envío. Los intentos repetidos de saltarse la plataforma pueden resultar
              en la suspensión de la cuenta.
            </p>
          </section>

          <section id="seguridad" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Seguridad y estafas</h2>
            <p className="mb-3">
              Como en cualquier marketplace, algunas personas intentan aprovecharse de compradoras y vendedoras
              nuevas. Estos son los trucos más comunes y cómo protegerte:
            </p>
            <ul className="list-disc list-inside space-y-2 mb-3">
              <li>
                <strong>Te piden coordinar por fuera</strong> (&ldquo;pásame tu whatsapp para no pagar comisión&rdquo;, &ldquo;te
                transfiero directo&rdquo;). Bdress Market no cobra comisión y ya resuelve el envío y el pago dentro de la
                plataforma — no hay ninguna razón real para salir del chat.
              </li>
              <li>
                <strong>Correos o links falsos</strong> que imitan a Bdress pidiéndote verificar tu tarjeta o tus
                datos. Los correos reales siempre llegan desde <strong>@bdressmarket.cl</strong> y sus links apuntan
                a <strong>bdressmarket.cl</strong>. Nunca te pedimos el número de tu tarjeta por correo, chat ni
                WhatsApp.
              </li>
              <li>
                <strong>Códigos QR o links de pago</strong> enviados por otra usuaria para &ldquo;completar&rdquo; una compra o
                venta. En Bdress Market el pago siempre se hace dentro del checkout oficial — nunca a través de un
                link o QR que te manda otra persona.
              </li>
            </ul>
            <p>
              Si recibes un mensaje o correo sospechoso, no respondas ni hagas clic en nada y escríbenos desde{' '}
              <Link href="/contacto" className="text-[#5a7a55] underline underline-offset-2">nuestra página de contacto</Link>.
            </p>
          </section>

          <section id="disputas" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Devoluciones y disputas</h2>
            <p className="mb-2">
              Si hay un problema con tu compra o venta — por ejemplo, la prenda no llegó, no corresponde a la
              descripción, o no fue despachada a tiempo — puedes abrir una disputa desde el detalle de tu orden,
              mientras la orden esté pagada, despachada o recién confirmada.
            </p>
            <p className="mb-2">
              Una vez que la compra pasa a completada — 2 días después de que confirmas la recepción, o 7 días
              desde el despacho si nunca confirmas — ya no se puede abrir una disputa desde la app. Si te pasó
              algo después de ese plazo, escríbenos igual desde nuestra{' '}
              <Link href="/contacto" className="text-black underline underline-offset-2">página de contacto</Link>{' '}
              y lo revisamos caso a caso.
            </p>
            <p className="mb-2">
              Nuestro equipo revisa cada disputa de forma manual y resuelve de una de estas formas:
            </p>
            <ul className="list-disc list-inside space-y-2 mb-2">
              <li>
                <strong>Liberamos el pago a la vendedora</strong> — si la prenda corresponde a lo publicado y todo
                está en orden.
              </li>
              <li>
                <strong>Reembolsamos directo, sin devolver la prenda</strong> — cuando no hay nada físico que
                devolver, por ejemplo si la prenda nunca fue despachada.
              </li>
              <li>
                <strong>Compensamos parcialmente en Crédito B-Dress</strong> — cuando el problema es menor (por
                ejemplo, una mancha chica no informada) y no amerita devolver la prenda. La compradora recibe
                Crédito B-Dress como compensación y la vendedora igual recibe su pago, descontando de ahí el monto
                de la compensación.
              </li>
              <li>
                <strong>Aprobamos la devolución</strong> — si la compradora ya tiene la prenda en sus manos y no
                corresponde a lo publicado o llegó dañada. En este caso te enviamos una etiqueta para devolverla
                (el envío de vuelta corre por cuenta de Bdress, no pagas nada) y el reembolso se procesa recién
                cuando la vendedora la recibe de vuelta — así ninguna de las dos partes queda perjudicada.
              </li>
            </ul>
            <p>
              En cualquiera de los dos casos de reembolso, se te devuelve el <strong>pago completo</strong>,
              incluida la Protección BDress — nunca nos quedamos con esa comisión si terminas usando la garantía
              que justamente pagaste para tener.
            </p>
          </section>

          <section id="cuentas" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Cuentas y conducta</h2>
            <p className="mb-2">
              Para registrarte necesitas ser mayor de 18 años y tener una cuenta bancaria a tu nombre en Chile para
              poder retirar tu Saldo B-Dress. Cada persona puede mantener solo <strong>una cuenta</strong> en Bdress
              Market — nos reservamos el derecho de suspender o fusionar cuentas que detectemos que pertenecen a la
              misma persona, por ejemplo si se usan para esquivar una calificación baja o una suspensión.
            </p>
            <p className="mb-2">
              Cada persona es responsable de la veracidad de la información de sus prendas publicadas: estado,
              talla, marca y fotos deben corresponder a la realidad.
            </p>
            <p>
              Nos reservamos el derecho de eliminar publicaciones que no cumplan con nuestras políticas, y de
              suspender cuentas ante conductas fraudulentas o incumplimientos reiterados.
            </p>
          </section>

          <section id="legal" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Responsabilidad y privacidad</h2>
            <p className="mb-2">
              Bdress Market es un intermediario entre compradoras y vendedoras — no somos responsables por la
              calidad, autenticidad o estado real de una prenda publicada, ni por el actuar de una usuaria fuera de
              lo que podemos mediar razonablemente a través de la Protección BDress y la resolución de disputas
              descrita más arriba.
            </p>
            <p className="mb-2">
              Tus datos personales (nombre, dirección, teléfono y los que entregues al registrarte o comprar) se
              usan únicamente para operar la plataforma — generar etiquetas de envío, procesar pagos y
              comunicarnos contigo — y nunca se venden a terceros. Más detalle en nuestra{' '}
              <Link href="/politica-de-privacidad" className="text-black underline underline-offset-2">Política de Privacidad</Link>.
            </p>
            <p>
              Podemos modificar estos Términos cuando lo necesitemos para reflejar cómo funciona la plataforma; si
              el cambio es significativo, lo vas a ver anunciado en el sitio o por correo. Seguir usando Bdress
              Market después de un cambio implica que lo aceptas.
            </p>
          </section>

          <section id="contacto" className="bg-white p-6 scroll-mt-4">
            <h2 className="text-sm font-medium text-black tracking-widest uppercase mb-3">Contacto</h2>
            <p>
              ¿Tienes dudas sobre estos términos o sobre una compra o venta puntual? Escríbenos desde nuestra{' '}
              <Link href="/contacto" className="text-black underline underline-offset-2">página de contacto</Link>.
            </p>
          </section>
        </div>
      </div>
    </div>
  )
}
