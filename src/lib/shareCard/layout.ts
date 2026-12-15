// Tarjeta de compartir de una sola prenda (a diferencia de la grilla 2x3 de
// instagramStory/layout.ts) — un único bloque vertical: logo, foto grande,
// datos, pie de página. El pie usa marginTop: 'auto' así que no hace falta
// calcular alturas hacia atrás: nada puede superponerse porque es una sola
// columna de flujo normal. Dos variantes comparten esta misma estructura:
// "story" (9:16, para historias / share sheet nativo) y "post" (4:5, el
// ratio máximo que Instagram acepta en feed/carrusel — un 9:16 ahí se
// recorta feo). PHOTO_HEIGHT en ambas está calculado a mano para dejar
// margen de sobra incluso con un título de 2 líneas (el máximo posible, por
// el line-clamp del template) — ver brand.md del proyecto si se ajusta.
export type ShareCardVariant = 'story' | 'post'

export interface ShareCardLayout {
  CANVAS_WIDTH: number
  CANVAS_HEIGHT: number
  BG_COLOR: string

  MARGIN_X: number
  MARGIN_TOP: number
  MARGIN_BOTTOM: number
  CONTENT_WIDTH: number

  LOGO_WIDTH: number
  LOGO_HEIGHT: number
  GAP_AFTER_LOGO: number

  PHOTO_HEIGHT: number
  PHOTO_BG: string
  GAP_AFTER_PHOTO: number

  BRAND_FONT_SIZE: number
  BRAND_COLOR: string
  BRAND_LETTER_SPACING: string

  TITLE_FONT_SIZE: number
  TITLE_COLOR: string
  TITLE_LINE_HEIGHT: number
  TITLE_MARGIN_TOP: number

  PRICE_FONT_SIZE: number
  PRICE_COLOR: string
  PRICE_MARGIN_TOP: number

  SIZE_FONT_SIZE: number
  SIZE_COLOR: string
  SIZE_MARGIN_TOP: number

  BADGE_FONT_SIZE: number
  BADGE_COLOR: string
  BADGE_BG: string
  BADGE_MARGIN_TOP: number

  FOOTER_FONT_SIZE: number
  FOOTER_COLOR: string
  FOOTER_LETTER_SPACING: string

  // true = marca/título a la izquierda y precio/talla a la derecha en una
  // sola franja bajo la foto (deja más alto para la foto en el 4:5).
  INFO_INLINE: boolean
}

const LOGO_ASPECT = 2172 / 724 // aspecto real de /logo.png

function logoHeight(width: number): number {
  return Math.round(width / LOGO_ASPECT)
}

export const storyLayout: ShareCardLayout = {
  CANVAS_WIDTH: 1080,
  CANVAS_HEIGHT: 1920,
  BG_COLOR: '#FFFFFF',

  MARGIN_X: 72,
  MARGIN_TOP: 90,
  MARGIN_BOTTOM: 80,
  CONTENT_WIDTH: 1080 - 72 * 2,

  LOGO_WIDTH: 240,
  LOGO_HEIGHT: logoHeight(240),
  GAP_AFTER_LOGO: 56,

  PHOTO_HEIGHT: 1120,
  PHOTO_BG: '#F4F2ED',
  GAP_AFTER_PHOTO: 44,

  BRAND_FONT_SIZE: 30,
  BRAND_COLOR: '#7fab87',
  BRAND_LETTER_SPACING: '3px',

  TITLE_FONT_SIZE: 52,
  TITLE_COLOR: '#1A1A1A',
  TITLE_LINE_HEIGHT: 1.15,
  TITLE_MARGIN_TOP: 10,

  PRICE_FONT_SIZE: 58,
  PRICE_COLOR: '#1A1A1A',
  PRICE_MARGIN_TOP: 24,

  SIZE_FONT_SIZE: 32,
  SIZE_COLOR: '#6B7280',
  SIZE_MARGIN_TOP: 14,

  BADGE_FONT_SIZE: 26,
  BADGE_COLOR: '#5a7a55',
  BADGE_BG: 'rgba(127,171,135,0.14)',
  BADGE_MARGIN_TOP: 28,

  FOOTER_FONT_SIZE: 32,
  FOOTER_COLOR: '#9CA3AF',
  FOOTER_LETTER_SPACING: '3px',

  INFO_INLINE: false,
}

// 1080x1350 (4:5) — el ratio más alto que Instagram permite en feed/carrusel
// sin recortar. Antes la foto ocupaba 952x800 (más ancha que alta) y los
// vestidos, casi siempre en foto vertical, salían sin cabeza ni pies. Ahora
// la foto usa casi toda la tarjeta (984x1040) y los datos van en una sola
// franja abajo (INFO_INLINE). Presupuesto: 40 + logo 50 + 24 + foto 1040 +
// 26 + franja ~81 + pie ~24 + 34 = ~1319px, deja ~30px de margen.
export const postLayout: ShareCardLayout = {
  CANVAS_WIDTH: 1080,
  CANVAS_HEIGHT: 1350,
  BG_COLOR: '#FFFFFF',

  MARGIN_X: 48,
  MARGIN_TOP: 40,
  MARGIN_BOTTOM: 34,
  CONTENT_WIDTH: 1080 - 48 * 2,

  LOGO_WIDTH: 150,
  LOGO_HEIGHT: logoHeight(150),
  GAP_AFTER_LOGO: 24,

  PHOTO_HEIGHT: 1040,
  PHOTO_BG: '#F4F2ED',
  GAP_AFTER_PHOTO: 26,

  BRAND_FONT_SIZE: 22,
  BRAND_COLOR: '#7fab87',
  BRAND_LETTER_SPACING: '2.5px',

  TITLE_FONT_SIZE: 34,
  TITLE_COLOR: '#1A1A1A',
  TITLE_LINE_HEIGHT: 1.15,
  TITLE_MARGIN_TOP: 6,

  PRICE_FONT_SIZE: 42,
  PRICE_COLOR: '#1A1A1A',
  PRICE_MARGIN_TOP: 0,

  SIZE_FONT_SIZE: 22,
  SIZE_COLOR: '#6B7280',
  SIZE_MARGIN_TOP: 4,

  BADGE_FONT_SIZE: 20,
  BADGE_COLOR: '#5a7a55',
  BADGE_BG: 'rgba(255,255,255,0.92)',
  BADGE_MARGIN_TOP: 0,

  FOOTER_FONT_SIZE: 20,
  FOOTER_COLOR: '#9CA3AF',
  FOOTER_LETTER_SPACING: '2.5px',

  INFO_INLINE: true,
}

export function getShareCardLayout(variant: ShareCardVariant): ShareCardLayout {
  return variant === 'post' ? postLayout : storyLayout
}
