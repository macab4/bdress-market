import { after } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { scorePendingListings } from '@/lib/listingQuality'
import Link from 'next/link'
import Image from 'next/image'
import { Listing } from '@/types'
import { CONDITION_GROUPS, conditionGroup, buyerProtectionFee, departmentEntry, productCategoryLabel, groupBrands } from '@/lib/catalog'
import { bareKey } from '@/lib/brands'
import { INTERNATIONAL_BADGE_LABEL } from '@/lib/international/content'
import FavoriteButton from '@/components/listings/FavoriteButton'
import SelectionProvider from '@/components/listings/SelectionProvider'
import SelectToggle from '@/components/listings/SelectToggle'
import ProtectedPrice from '@/components/listings/ProtectedPrice'
import CatalogFilters from '@/components/listings/CatalogFilters'
import SaveSearchButton from '@/components/listings/SaveSearchButton'
import RatingBadge from '@/components/reviews/RatingBadge'
import { getSellerRatings } from '@/lib/reviews'
import { getFavoriteCounts } from '@/lib/favorites'
import SellPromoBlock from '@/components/home/SellPromoBlock'
import TrackedSellLink from '@/components/home/TrackedSellLink'

const PAGE_SIZE = 60 // divisible por 2, 3, 4 y 5 columnas

function getPageRange(current: number, total: number): (number | '…')[] {
  const range: (number | '…')[] = []
  const left = Math.max(2, current - 1)
  const right = Math.min(total - 1, current + 1)

  range.push(1)
  if (left > 2) range.push('…')
  for (let i = left; i <= right; i++) range.push(i)
  if (right < total - 1) range.push('…')
  if (total > 1) range.push(total)
  return range
}

// Ninguna vendedora puede ocupar más de `maxPer` lugares dentro de cada
// tramo de `span` prendas seguidas — evita el efecto "3 Conjunto Baymo
// seguidos" cuando alguien sube muchas prendas de una vez. Mantiene el orden
// original todo lo posible: solo adelanta la siguiente prenda permitida.
// Precio que paga la compradora (prenda + protección). Es el único que se
// muestra en el inicio: mostrar dos precios se leía como un descuento al revés.
function buyerTotal(price: number) {
  return price + buyerProtectionFee(price)
}

// Solo se marca lo nuevo: que una prenda sea usada es lo normal aquí, y la
// etiqueta "Usado" en cada foto solo tapaba la prenda.
function newBadge(condition: string): string | null {
  if (condition === 'nuevo_con_etiquetas') return 'Nuevo con etiqueta'
  if (conditionGroup(condition) === 'nuevo') return 'Nuevo'
  return null
}

function spreadSellers<T extends { seller_id: string }>(items: T[], maxPer = 2, span = 8): T[] {
  const out: T[] = []
  const queue = [...items]
  while (queue.length > 0) {
    const recent = out.slice(-span)
    const idx = queue.findIndex(it => recent.filter(r => r.seller_id === it.seller_id).length < maxPer)
    out.push(queue.splice(idx === -1 ? 0 : idx, 1)[0])
  }
  return out
}

interface HomeSearchParams {
  q?: string; category?: string; productCategory?: string; productType?: string
  size?: string; brand?: string; min?: string; max?: string; condition?: string; color?: string
  material?: string; occasion?: string; length?: string; sort?: string; page?: string
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<HomeSearchParams>
}) {
  const params = await searchParams
  const supabase = await createClient()

  const page = Math.max(1, parseInt(params.page ?? '1') || 1)

  // Los filtros se calculan una vez y se aplican igual a la grilla y a la
  // fila Destacadas: a las vendedoras que pagan se les promete que su prenda
  // aparece "sin importar cómo la gente ordene o filtre".
  let searchOr: string | null = null
  if (params.q) {
    // La coma y el paréntesis rompen la gramática del filtro or() de PostgREST,
    // así que se descartan del término en vez de tener que escaparlos.
    const term = params.q.replace(/[,()]/g, ' ').trim()
    if (term) {
      const orParts = [
        `title.ilike.%${term}%`, `brand.ilike.%${term}%`, `description.ilike.%${term}%`,
        `material.ilike.%${term}%`, `style.ilike.%${term}%`,
      ]
      // Si el término calza (tras normalizar formato — nunca por similitud)
      // con un alias de marca ya registrado, también trae los productos de
      // esa marca aunque su texto crudo no contenga el término tal cual se
      // tipeó (ej. buscar "The Are" debe encontrar listings guardados como
      // "THE-ARE"). Ver src/lib/brands.ts.
      const { data: aliasMatch } = await supabase
        .from('brand_aliases')
        .select('brand_id')
        .eq('normalized_alias', bareKey(term))
        .maybeSingle()
      if (aliasMatch) orParts.push(`brand_id.eq.${aliasMatch.brand_id}`)
      searchOr = orParts.join(',')
    }
  }

  // El filtro llega como un slug. Primero intenta resolver contra una marca
  // canónica real (brand_id — ver src/lib/brands.ts). Si no existe ninguna
  // marca con ese slug (listings todavía no migrados al backfill), cae al
  // agrupamiento viejo por texto para no romper el link mientras tanto.
  let brandGroup: { slug: string; label: string } | undefined
  let brandId: string | null = null
  let brandVariants: string[] | null = null
  if (params.brand) {
    const { data: brandRow } = await supabase.from('brands').select('id, display_name, slug').eq('slug', params.brand).maybeSingle()
    if (brandRow) {
      brandId = brandRow.id
      brandGroup = { slug: brandRow.slug, label: brandRow.display_name }
    } else {
      const { data: brandRows } = await supabase.from('listings').select('brand').eq('status', 'active').not('brand', 'eq', '')
      const legacyGroup = groupBrands((brandRows ?? []).map(r => r.brand)).find(g => g.slug === params.brand)
      brandVariants = legacyGroup ? [...legacyGroup.variants] : ['__sin_coincidencia__']
      brandGroup = legacyGroup
    }
  }
  const conditionGroupFilter = params.condition ? CONDITION_GROUPS.find(g => g.value === params.condition) : undefined

  function filteredQuery() {
    let q = supabase
      .from('listings')
      .select('*, seller:profiles(id, name, city, avatar_url), brand_ref:brands(id, display_name, slug)', { count: 'exact' })
      .eq('status', 'active')
    if (searchOr) q = q.or(searchOr)
    if (params.category) q = q.eq('category', params.category)
    if (params.productCategory) q = q.eq('product_category', params.productCategory)
    if (params.productType) q = q.eq('product_type', params.productType)
    if (params.size) q = q.eq('size', params.size)
    if (brandId) q = q.eq('brand_id', brandId)
    if (brandVariants) q = q.in('brand', brandVariants)
    if (conditionGroupFilter) q = q.in('condition', conditionGroupFilter.conditions)
    if (params.color) q = q.overlaps('colors', params.color.split(','))
    if (params.material) q = q.eq('material', params.material)
    if (params.occasion) q = q.overlaps('occasion', params.occasion.split(','))
    if (params.length) q = q.eq('length', params.length)
    if (params.min) q = q.gte('price', parseInt(params.min))
    if (params.max) q = q.lte('price', parseInt(params.max))
    return q
  }
  let query = filteredQuery()

  // "Más populares" no tiene una columna que ordenar directamente en la base
  // de datos — se resuelve trayendo los ids que matchean el resto de los
  // filtros, contando sus favoritos aparte (getFavoriteCounts, solo lectura)
  // y paginando en memoria. Con el tamaño actual del catálogo esto es
  // liviano; si el catálogo crece mucho, esto debería pasar a una columna
  // contador.
  type ListingWithSeller = Listing & { seller: { name: string; city: string } }
  let listings: ListingWithSeller[] | null = null
  // Pool ya rankeado de "Recomendados" — de acá salen las fotos del bloque
  // principal y las filas curadas, sin consultas extra a la base.
  let rankedPool: ListingWithSeller[] = []
  let totalCount = 0

  if (params.sort === 'populares') {
    const { data: matchRows } = await query.select('id, seller_deprioritized')
    const rows = matchRows ?? []
    const ids = rows.map(r => r.id)
    totalCount = ids.length

    let orderedIds = ids
    if (ids.length > 0) {
      const deprioritized = new Set(rows.filter(r => r.seller_deprioritized).map(r => r.id))
      const counts = await getFavoriteCounts(ids)
      orderedIds = [...ids].sort((a, b) => {
        const demoted = Number(deprioritized.has(a)) - Number(deprioritized.has(b))
        if (demoted !== 0) return demoted
        return (counts[b] ?? 0) - (counts[a] ?? 0)
      })
    }
    const from = (page - 1) * PAGE_SIZE
    const pageIds = orderedIds.slice(from, from + PAGE_SIZE)
    if (pageIds.length > 0) {
      const { data } = await supabase
        .from('listings')
        .select('*, seller:profiles(id, name, city, avatar_url), brand_ref:brands(id, display_name, slug)')
        .in('id', pageIds)
      const byId = new Map((data ?? []).map(l => [l.id, l]))
      listings = pageIds.map(id => byId.get(id)).filter((l): l is ListingWithSeller => !!l)
    } else {
      listings = []
    }
  } else if (params.sort === 'recientes' || params.sort === 'precio_asc' || params.sort === 'precio_desc') {
    // seller_deprioritized siempre manda primero: una vendedora marcada así
    // (ver /admin/users/[id]) queda al final del catálogo sin importar el
    // orden elegido, y sin que "Renovar" (bumped_at) se lo salte.
    query = query.order('seller_deprioritized', { ascending: true })
    switch (params.sort) {
      case 'recientes':
        // Estrictamente fecha de publicación — a diferencia de "Recomendados"
        // (el default), acá no entra ningún otro criterio. created_at, no
        // bumped_at: "Renovar" no debe alterar este orden en particular.
        query = query.order('created_at', { ascending: false })
        break
      case 'precio_asc':
        query = query.order('price', { ascending: true })
        break
      case 'precio_desc':
        query = query.order('price', { ascending: false })
        break
    }
    const from = (page - 1) * PAGE_SIZE
    const { data, count } = await query.range(from, from + PAGE_SIZE - 1)
    listings = data as typeof listings
    totalCount = count ?? 0
  } else {
    // "Recomendados" — default (sin params.sort, o sort=recomendados
    // explícito, o cualquier valor viejo/desconocido como el "antiguas" que
    // se sacó del selector). Sin columna de relevancia en la base, así que
    // en vez de traer todo el catálogo que matchea el filtro (la trampa de
    // performance que ya advertía el comentario de "populares" arriba), se
    // trae un pool ACOTADO — ordenado por fecha — y se reordena en memoria
    // solo ese pool, nunca el catálogo completo.
    // Etapa 3: además de seller_deprioritized, la base ya ordena por
    // home_boosted ("Subir al inicio" de la admin) y low_quality (nota IA
    // 1-2) — así esos cambios de posición son estables entre páginas, cosa
    // que el reordenamiento en memoria por ventanas no puede garantizar.
    query = query
      .order('seller_deprioritized', { ascending: true })
      .order('home_boosted', { ascending: false })
      .order('low_quality', { ascending: true })
      .order('bumped_at', { ascending: false })
    const POOL_MULTIPLIER = 3
    const poolLimit = Math.min(page * PAGE_SIZE * POOL_MULTIPLIER, 480)
    const { data, count } = await query.limit(poolLimit)
    totalCount = count ?? 0
    const pool = (data ?? []) as ListingWithSeller[]

    // Sin un tag inequívoco de "vestido de fiesta" en la taxonomía (ver
    // diagnóstico), se prioriza product_type = 'Vestidos' en general, de
    // forma suave — nunca se excluye el resto, solo se reordena dentro de
    // ventanas chicas (WINDOW) para no enterrar categorías enteras en vez
    // de simplemente mejorar su visibilidad. Una prenda claramente pobre
    // (pocas fotos, sin descripción ni marca) se corre al final de su
    // propia ventana, nunca sale de ella.
    function isVestido(l: ListingWithSeller) { return l.product_type === 'Vestidos' }
    function isSparse(l: ListingWithSeller) {
      return (l.photos?.length ?? 0) < 2 && !l.description?.trim() && !l.brand?.trim()
    }
    function rank(l: ListingWithSeller) {
      return (isVestido(l) ? 0 : 2) + (isSparse(l) ? 1 : 0)
    }
    // Popularidad (Etapa 2) — view_count (propio de la prenda) + favoritos
    // (los favoritos pesan más: son una señal de intención más fuerte que
    // una vista de paso). Solo desempata DENTRO de cada bucket de rank(),
    // nunca saca nada de su ventana ni le gana a la categoría/completitud.
    const poolFavoriteCounts = await getFavoriteCounts(pool.map(l => l.id))
    function popularity(l: ListingWithSeller) {
      return l.view_count + (poolFavoriteCounts[l.id] ?? 0) * 3
    }
    // Nota IA de la foto (Etapa 3) — dentro de cada ventana manda por sobre
    // la categoría: una foto de 5 sube antes que un vestido con foto de 3.
    // Sin nota todavía cuenta como 3 (neutra).
    function quality(l: ListingWithSeller) { return l.quality_score ?? 3 }
    const WINDOW = 12
    const ranked: ListingWithSeller[] = []
    for (let i = 0; i < pool.length; i += WINDOW) {
      const chunk = pool.slice(i, i + WINDOW)
      // Sort estable: a igual quality(), rank() Y popularity(), mantiene el
      // orden ya traído de la base.
      chunk.sort((a, b) => quality(b) - quality(a) || rank(a) - rank(b) || popularity(b) - popularity(a))
      ranked.push(...chunk)
    }
    rankedPool = spreadSellers(ranked)
    const from = (page - 1) * PAGE_SIZE
    listings = rankedPool.slice(from, from + PAGE_SIZE)

    // Prendas nuevas sin nota se evalúan solas, de a pocas, después de
    // responder — nunca retrasa la home. El botón de /admin/listings sirve
    // para el lote inicial grande.
    if (pool.some(l => !l.quality_scored_at)) {
      after(() => scorePendingListings(createAdminClient(), 5))
    }
  }

  const isDefaultView = page === 1 && !params.q && !params.category && !params.productCategory && !params.productType &&
    !params.size && !params.brand && !params.condition && !params.color && !params.material && !params.occasion &&
    !params.length && !params.min && !params.max && (!params.sort || params.sort === 'recomendados')

  const [{ data: { user } }, { data: featuredListings }] = await Promise.all([
    supabase.auth.getUser(),
    page === 1
      ? filteredQuery()
          .gt('featured_until', new Date().toISOString())
          .order('featured_until', { ascending: false })
          .limit(20) as unknown as Promise<{ data: (Listing & { seller: { name: string; city: string } })[] | null }>
      : Promise.resolve({ data: null }),
  ])

  const isAdmin = user?.email === process.env.ADMIN_EMAIL

  // Vitrina: solo fotos con nota IA 4-5. Mientras no haya notas (prendas
  // recién subidas), cae a prendas con al menos 2 fotos para no quedar vacía.
  const anyScored = rankedPool.some(l => l.quality_score != null)
  const looksGood = (l: ListingWithSeller) =>
    anyScored ? (l.quality_score ?? 0) >= 4 : (l.photos?.length ?? 0) >= 2
  function pick(filter: (l: ListingWithSeller) => boolean, n: number, exclude = new Set<string>()) {
    const out: ListingWithSeller[] = []
    const perSeller: Record<string, number> = {}
    for (const l of rankedPool) {
      if (out.length >= n) break
      if (exclude.has(l.id) || !l.photos?.[0] || !looksGood(l) || !filter(l)) continue
      if ((perSeller[l.seller_id] ?? 0) >= 1) continue
      perSeller[l.seller_id] = (perSeller[l.seller_id] ?? 0) + 1
      out.push(l)
    }
    return out
  }
  const heroPicks = isDefaultView ? pick(l => l.product_type === 'Vestidos', 4) : []
  const heroIds = new Set(heroPicks.map(l => l.id))
  const eventRow = isDefaultView ? pick(l => l.product_type === 'Vestidos', 10, heroIds) : []
  const eventIds = new Set([...heroIds, ...eventRow.map(l => l.id)])
  const newRow = isDefaultView ? pick(l => l.condition === 'nuevo_con_etiquetas', 10, eventIds) : []
  const curatedRows = [
    { title: 'Vestidos para tu próximo evento', href: '/?productType=Vestidos', items: eventRow },
    { title: 'Nuevos con etiqueta', href: '/?condition=nuevo', items: newRow },
  ].filter(r => r.items.length >= 4)

  // Lo que ya se vio arriba (bloque principal, filas, Destacadas) baja al final
  // de la primera página de la grilla en vez de repetirse al tiro. No cambia
  // qué prendas tiene cada página, solo el orden dentro de la primera.
  const shownAbove = new Set([
    ...heroIds,
    ...curatedRows.flatMap(r => r.items.map(l => l.id)),
    ...(featuredListings ?? []).map(l => l.id),
  ])
  if (page === 1 && listings && shownAbove.size > 0) {
    listings = [...listings.filter(l => !shownAbove.has(l.id)), ...listings.filter(l => shownAbove.has(l.id))]
  }

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  function pageUrl(targetPage: number) {
    const usp = new URLSearchParams()
    if (params.q) usp.set('q', params.q)
    if (params.category) usp.set('category', params.category)
    if (params.productCategory) usp.set('productCategory', params.productCategory)
    if (params.productType) usp.set('productType', params.productType)
    if (params.size) usp.set('size', params.size)
    if (params.brand) usp.set('brand', params.brand)
    if (params.condition) usp.set('condition', params.condition)
    if (params.color) usp.set('color', params.color)
    if (params.material) usp.set('material', params.material)
    if (params.occasion) usp.set('occasion', params.occasion)
    if (params.length) usp.set('length', params.length)
    if (params.min) usp.set('min', params.min)
    if (params.max) usp.set('max', params.max)
    if (params.sort) usp.set('sort', params.sort)
    if (targetPage > 1) usp.set('page', String(targetPage))
    const qs = usp.toString()
    return qs ? `/?${qs}` : '/'
  }

  const dept = params.category ? departmentEntry(params.category) : undefined
  const pcLabel = dept && params.productCategory ? productCategoryLabel(params.category!, params.productCategory) : null
  const breadcrumbParts = dept?.label
    ? [dept.label, pcLabel, params.productType].filter(Boolean)
    : brandGroup ? ['Marcas', brandGroup.label] : []
  const pageTitle = params.productType || pcLabel || dept?.label || brandGroup?.label || 'Todas las prendas'

  let favoritedIds = new Set<string>()
  if (user && listings && listings.length > 0) {
    const { data: favorites } = await supabase
      .from('favorites')
      .select('listing_id')
      .eq('user_id', user.id)
      .in('listing_id', listings.map(l => l.id))
    favoritedIds = new Set((favorites ?? []).map(f => f.listing_id))
  }

  const sellerRatings = listings
    ? await getSellerRatings(supabase, listings.map(l => l.seller_id))
    : {}
  const favoriteCounts = listings ? await getFavoriteCounts(listings.map(l => l.id)) : {}

  return (
    <div className="min-h-screen bg-[#EBEBEB]">
      {/* Hero — compacto y con ropa real: la primera impresión la dan las
          mejores fotos del catálogo (nota IA 4-5), no un bloque de texto. La
          barra verde de "Vende tu ropa" se sacó del home: el botón de venta
          ya está acá y eran demasiadas franjas antes de la primera prenda. */}
      {/* Solo en el inicio: si la persona ya filtró o buscó, el bloque negro
          solo empujaba los resultados hacia abajo. */}
      {isDefaultView && (
      <div className="bg-black text-white">
        <div className="max-w-7xl mx-auto px-4 py-8 md:py-10 md:flex md:items-center md:gap-10">
          <div className="text-center md:text-left md:w-2/5 flex-shrink-0">
            <h1 className="mb-3">
              <Image src="/logo-white.png" alt="Bdress Market" width={280} height={93} priority className="mx-auto md:mx-0 h-auto w-[180px] sm:w-[220px]" />
            </h1>
            <p className="font-serif text-xl sm:text-2xl leading-snug">
              Vestidos de fiesta y moda de segunda mano
            </p>
            <p className="text-sm text-gray-400 mt-2 max-w-sm mx-auto md:mx-0">
              Compra y vende entre personas, con tu pago protegido hasta que recibes la prenda.
            </p>
            <div className="flex items-center justify-center md:justify-start gap-3 mt-6">
              <a
                href="#catalogo"
                className="bg-white text-black text-xs tracking-widest uppercase px-5 py-3 hover:bg-gray-200 transition"
              >
                Ver prendas
              </a>
              <TrackedSellLink
                isLoggedIn={user !== null}
                eventName="click_home_sell_hero"
                className="bg-[#7fab87] text-white text-xs tracking-widest uppercase px-5 py-3 hover:bg-[#6f9678] transition"
              >
                Vender mi prenda
              </TrackedSellLink>
            </div>
          </div>
          {heroPicks.length >= 3 && (
            <div className="grid grid-cols-3 md:grid-cols-4 gap-2 mt-8 md:mt-0 flex-1">
              {heroPicks.map((l, i) => (
                <Link key={l.id} href={`/listings/${l.id}`}
                  className={`relative aspect-[3/4] overflow-hidden bg-gray-900 group ${i === 3 ? 'hidden md:block' : ''}`}>
                  <Image src={l.photos[0]} alt={l.title} fill sizes="(min-width: 768px) 15vw, 33vw"
                    className="object-cover group-hover:scale-105 transition duration-500" priority={i < 2} />
                  <span className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-black/70 to-transparent text-[10px] sm:text-xs px-2 pt-6 pb-2 truncate">
                    ${buyerTotal(l.price).toLocaleString('es-CL')}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      )}

      {/* Filtros */}
      <div id="catalogo">
        <CatalogFilters />
      </div>

      {/* Destacadas — prendas pagadas (aparecen arriba del catálogo, siempre).
          Formato catálogo de tienda: foto completa sobre fondo crema, sin
          recortar ni etiquetas encima, para que fotos de producto sobre fondo
          blanco se vean intencionales. mix-blend-multiply funde el blanco de
          la foto con el crema. */}
      {featuredListings && featuredListings.length > 0 && (
        <div className="max-w-7xl mx-auto px-4 pt-8">
          <h2 className="font-serif text-lg mb-4">Destacadas</h2>
          <div className="flex gap-4 overflow-x-auto snap-x pb-2">
            {featuredListings.map((listing) => (
              <Link
                key={listing.id}
                href={`/listings/${listing.id}`}
                className="group bg-white flex-shrink-0 snap-start w-[46%] sm:w-[31%] lg:w-[calc((100%-4rem)/5)]"
              >
                <div className="aspect-[4/5] bg-[#F4F2ED] relative overflow-hidden">
                  {listing.photos[0] ? (
                    <div className="absolute inset-3">
                      <Image
                        src={listing.photos[0]}
                        alt={listing.title}
                        fill
                        sizes="(min-width: 1024px) 20vw, (min-width: 640px) 31vw, 46vw"
                        className="object-contain mix-blend-multiply group-hover:scale-[1.03] transition duration-300"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs">Sin foto</div>
                  )}
                  {listing.source_type === 'international_on_demand' && (
                    <span className="absolute top-2 right-2 bg-black/80 text-white text-[9px] tracking-widest uppercase px-2 py-1">
                      {INTERNATIONAL_BADGE_LABEL}
                    </span>
                  )}
                </div>
                <div className="px-3 py-2.5">
                  <p className="text-[10px] tracking-widest text-gray-500 uppercase truncate">{listing.brand_ref?.display_name || listing.brand || 'Sin marca'}</p>
                  <p className="text-sm truncate mt-0.5">{listing.title}</p>
                  <div className="flex items-baseline justify-between mt-1">
                    <p className="text-sm font-semibold text-[#5a7a55]">${buyerTotal(listing.price).toLocaleString('es-CL')}</p>
                    <p className="text-[11px] text-gray-500">{listing.size}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Filas curadas — solo vista por defecto, solo fotos buenas, máximo
          una prenda por vendedora en cada fila. */}
      {curatedRows.map(row => (
        <div key={row.title} className="max-w-7xl mx-auto px-4 pt-8">
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-serif text-lg">{row.title}</h2>
            <Link href={row.href} className="text-[10px] tracking-widest uppercase text-gray-500 hover:text-black">Ver todo →</Link>
          </div>
          <div className="flex gap-4 overflow-x-auto pb-2">
            {row.items.map(listing => (
              <Link key={listing.id} href={`/listings/${listing.id}`} className="group bg-white flex-shrink-0 w-40 sm:w-48">
                <div className="aspect-[3/4] bg-gray-100 overflow-hidden relative">
                  <Image src={listing.photos[0]} alt={listing.title} fill sizes="192px" className="object-cover group-hover:scale-105 transition duration-300" />
                  {newBadge(listing.condition) && (
                    <span className="absolute top-2 left-2 bg-white text-[9px] tracking-widest uppercase px-2 py-1">
                      {newBadge(listing.condition)}
                    </span>
                  )}
                </div>
                <div className="p-2">
                  <p className="text-[10px] tracking-widest text-gray-500 uppercase truncate">{listing.brand_ref?.display_name || listing.brand || 'Sin marca'}</p>
                  <p className="text-xs font-medium truncate">{listing.title}</p>
                  <div className="flex items-center justify-between mt-0.5">
                    <p className="text-sm font-semibold text-[#5a7a55]">${buyerTotal(listing.price).toLocaleString('es-CL')}</p>
                    <p className="text-[10px] text-gray-500">{listing.size}</p>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ))}

      {/* Grid */}
      <div className="max-w-7xl mx-auto px-4 py-8">
        {isDefaultView && <h2 className="font-serif text-lg mb-1">Todas las prendas</h2>}
        {(breadcrumbParts.length > 0 || (user && !isDefaultView)) && (
          <div className="mb-4 flex items-start justify-between gap-4">
            {breadcrumbParts.length > 0 ? (
              <div>
                <p className="text-[10px] tracking-widest uppercase text-gray-400 mb-1">
                  <Link href="/" className="hover:text-black">Inicio</Link>
                  {breadcrumbParts.map((part, i) => <span key={i}> / {part}</span>)}
                </p>
                <h1 className="font-serif text-xl">{pageTitle}</h1>
              </div>
            ) : <div />}
            {user && !isDefaultView && <SaveSearchButton />}
          </div>
        )}
        {listings && listings.length > 0 ? (
          <>
            <p className="text-xs text-gray-500 mb-6">
              {totalCount} {totalCount === 1 ? 'prenda disponible' : 'prendas disponibles'}
            </p>
            <SelectionProvider>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
              {listings.map((listing) => (
                <Link key={listing.id} href={`/listings/${listing.id}`} className="group bg-white">
                  <div className="aspect-[3/4] bg-gray-100 overflow-hidden relative">
                    {listing.photos[0] ? (
                      <>
                        <Image
                          src={listing.photos[0]}
                          alt={listing.title}
                          fill
                          className={`object-cover transition duration-300 ${
                            listing.photos[1] ? 'group-hover:opacity-0' : 'group-hover:scale-105'
                          }`}
                        />
                        {listing.photos[1] && (
                          <Image
                            src={listing.photos[1]}
                            alt={listing.title}
                            fill
                            className="object-cover absolute inset-0 opacity-0 group-hover:opacity-100 transition duration-300"
                          />
                        )}
                      </>
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300 text-xs">
                        Sin foto
                      </div>
                    )}
                    <div className="absolute top-2 left-2 flex flex-col items-start gap-1">
                      {newBadge(listing.condition) && (
                        <span className="bg-white text-[9px] tracking-widest uppercase px-2 py-1">
                          {newBadge(listing.condition)}
                        </span>
                      )}
                      {listing.featured_until && new Date(listing.featured_until) > new Date() && (
                        <span className="bg-[#7fab87] text-white text-[9px] tracking-widest uppercase px-2 py-1">
                          Destacada
                        </span>
                      )}
                      {listing.source_type === 'international_on_demand' && (
                        <span className="bg-black/80 text-white text-[9px] tracking-widest uppercase px-2 py-1">
                          {INTERNATIONAL_BADGE_LABEL}
                        </span>
                      )}
                    </div>
                    {isAdmin && (
                      <div className="absolute top-2 right-2">
                        <SelectToggle listingId={listing.id} />
                      </div>
                    )}
                    <div className="absolute bottom-2 right-2">
                      <FavoriteButton
                        listingId={listing.id}
                        initialFavorited={favoritedIds.has(listing.id)}
                        initialCount={favoriteCounts[listing.id] ?? 0}
                        isLoggedIn={user !== null}
                      />
                    </div>
                  </div>
                  <div className="p-3">
                    <p className="text-[10px] tracking-widest text-gray-500 uppercase truncate">{listing.brand_ref?.display_name || listing.brand || 'Sin marca'}</p>
                    <p className="text-sm font-medium truncate mt-0.5">{listing.title}</p>
                    <div className="flex items-center justify-between mt-1">
                      <ProtectedPrice price={listing.price} size="sm" />
                      <p className="text-[11px] text-gray-500">{listing.size}</p>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <p className="text-[10px] text-gray-500 truncate">{listing.seller?.name}</p>
                      {sellerRatings[listing.seller_id] && (
                        <RatingBadge rating={sellerRatings[listing.seller_id].avg} count={sellerRatings[listing.seller_id].count} />
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            </SelectionProvider>

            {totalPages > 1 && (
              <div className="flex items-center justify-center flex-wrap gap-1.5 mt-10">
                <Link
                  href={pageUrl(Math.max(1, page - 1))}
                  aria-disabled={page === 1}
                  className={`px-3 h-9 flex items-center text-xs border border-gray-200 ${
                    page === 1 ? 'pointer-events-none text-gray-300' : 'hover:border-gray-400'
                  }`}
                >
                  ‹ Anterior
                </Link>

                {getPageRange(page, totalPages).map((p, i) =>
                  p === '…' ? (
                    <span key={`ellipsis-${i}`} className="px-1 text-xs text-gray-300">…</span>
                  ) : (
                    <Link
                      key={p}
                      href={pageUrl(p)}
                      className={`w-9 h-9 flex items-center justify-center text-xs border ${
                        p === page ? 'border-[#7fab87] bg-[#7fab87] text-white' : 'border-gray-200 hover:border-gray-400'
                      }`}
                    >
                      {p}
                    </Link>
                  )
                )}

                <Link
                  href={pageUrl(Math.min(totalPages, page + 1))}
                  aria-disabled={page === totalPages}
                  className={`px-3 h-9 flex items-center text-xs border border-gray-200 ${
                    page === totalPages ? 'pointer-events-none text-gray-300' : 'hover:border-gray-400'
                  }`}
                >
                  Siguiente ›
                </Link>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-20">
            <p className="text-gray-700 text-sm font-medium">No encontramos prendas con estos filtros.</p>
            <p className="text-gray-400 text-xs mt-1">Prueba eliminando algunos filtros o revisa todas las prendas disponibles.</p>
            <Link href="/" className="text-[#7fab87] text-xs underline mt-3 inline-block">Ver todas las prendas</Link>
          </div>
        )}
      </div>

      {isDefaultView && <SellPromoBlock isLoggedIn={user !== null} />}
    </div>
  )
}
