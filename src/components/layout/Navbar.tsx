import Link from 'next/link'
import Image from 'next/image'
import { Heart, MessageCircle, Bell, ShoppingBag } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'

export default async function Navbar() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let unreadCount = 0
  let unreadNotifications = 0
  let cartCount = 0
  if (user) {
    const [
      { count: messagesCount, error: messagesError },
      { count: notifCount, error: notifError },
      { count: cartItemsCount, error: cartError },
    ] = await Promise.all([
      supabase
        .from('messages')
        .select('*', { count: 'exact', head: true })
        .eq('receiver_id', user.id)
        .is('read_at', null),
      supabase
        .from('notifications')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .is('read_at', null),
      supabase
        .from('cart_items')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', user.id),
    ])
    if (messagesError) console.error('Error al contar mensajes no leídos:', messagesError.message)
    if (notifError) console.error('Error al contar notificaciones no leídas:', notifError.message)
    if (cartError) console.error('Error al contar prendas en el carrito:', cartError.message)
    unreadCount = messagesCount ?? 0
    unreadNotifications = notifCount ?? 0
    cartCount = cartItemsCount ?? 0
  }

  return (
    <nav className="bg-white border-b border-gray-100 px-4 py-3">
      <div className="max-w-5xl mx-auto flex items-center justify-between">
        <Link href="/" className="flex items-center">
          <Image src="/logo.png" alt="Bdress Market" width={160} height={53} priority className="h-9 w-auto" />
        </Link>

        {/* Celular sin sesión: el menú de escritorio está oculto y el único
            acceso era "Ingresar" en la barra de abajo, que se ve desactivado.
            Quien ya tiene cuenta lo busca arriba a la derecha. */}
        {!user && (
          <div className="flex md:hidden items-center gap-3">
            <Link href="/auth/login" className="text-[11px] text-gray-700 tracking-widest uppercase px-1 py-2">
              Ingresar
            </Link>
            <Link href="/auth/register"
              className="bg-[#7fab87] text-white text-[10px] tracking-widest uppercase px-3 py-2 hover:bg-[#6f9678] transition">
              Crear cuenta
            </Link>
          </div>
        )}

        <div className="hidden md:flex items-center gap-6">
          {user ? (
            <>
              <Link href="/listings/new"
                className="bg-[#7fab87] text-white text-[10px] tracking-widest uppercase px-4 py-2 hover:bg-[#6f9678] transition">
                + Vender
              </Link>
              <Link href="/dashboard/sales" className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                Mis ventas
              </Link>
              <Link href="/dashboard/wallet" className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                Mi saldo
              </Link>
              <Link href="/dashboard/purchases" className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                Mis compras
              </Link>
              <Link href="/dashboard/offers" className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                Mis ofertas
              </Link>
              <Link href="/dashboard/saved-searches" className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                Mis búsquedas
              </Link>
              <Link href="/dashboard/referrals" className="text-xs text-[#5a7a55] hover:text-black tracking-widest uppercase">
                Invita y gana
              </Link>
              <Link href="/dashboard/messages" className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                <MessageCircle size={14} />
                Mensajes
                {unreadCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-[#7fab87] text-white text-[9px] flex items-center justify-center normal-case tracking-normal">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>
              <Link href="/favorites" aria-label="Favoritos" className="text-gray-500 hover:text-black">
                <Heart size={18} />
              </Link>
              <Link href="/cart" aria-label="Carrito" className="relative text-gray-500 hover:text-black">
                <ShoppingBag size={18} />
                {cartCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#7fab87] text-white text-[9px] flex items-center justify-center">
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
              </Link>
              <Link href="/notifications" aria-label="Notificaciones" className="relative text-gray-500 hover:text-black">
                <Bell size={18} />
                {unreadNotifications > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#7fab87] text-white text-[9px] flex items-center justify-center">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </Link>
              <Link href={`/profile/${user.id}`} className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                Mi perfil
              </Link>
              {user.email === process.env.ADMIN_EMAIL && (
                <Link href="/admin" className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                  Admin
                </Link>
              )}
              <form action="/auth/signout" method="POST">
                <button className="text-xs text-gray-400 hover:text-black tracking-widest uppercase">
                  Salir
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/auth/login" className="text-xs text-gray-500 hover:text-black tracking-widest uppercase">
                Ingresar
              </Link>
              <Link href="/auth/register"
                className="bg-[#7fab87] text-white text-[10px] tracking-widest uppercase px-4 py-2 hover:bg-[#6f9678] transition">
                Registrarse
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  )
}
