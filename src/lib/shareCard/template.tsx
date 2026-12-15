import type { ImageDisplayMode } from '../instagramStory/imageValidation'
import type { ShareCardLayout } from './layout'

export interface ShareCardProps {
  title: string
  brand: string | null
  priceLabel: string
  size: string | null // null = no aplica (ej. accesorios), no se muestra
  photo: { dataUri: string; mode: ImageDisplayMode; width?: number; height?: number } | null
  logoDataUri: string
  badgeLabel: string | null // null = no es envío internacional, no se muestra
  siteLabel: string
  layout: ShareCardLayout
}

// Si recortar para llenar el marco le quita a la foto más de este porcentaje
// por lado, se muestra completa (con fondo crema a los costados) en vez de
// recortarla. Así un vestido en foto vertical nunca pierde la cabeza ni los
// pies, y una foto casi del mismo formato que el marco sí lo llena entero.
const MAX_CROP = 0.08

type PhotoFit =
  | { kind: 'product' } // prenda aislada sobre fondo claro: completa, con aire alrededor
  | { kind: 'cover' }
  | { kind: 'whole'; width: number; height: number }

function photoFit(photo: NonNullable<ShareCardProps['photo']>, frameW: number, frameH: number): PhotoFit {
  if (photo.mode === 'contain') return { kind: 'product' }
  if (!photo.width || !photo.height) return { kind: 'cover' }
  const photoRatio = photo.width / photo.height
  const frameRatio = frameW / frameH
  const crop = 1 - Math.min(photoRatio, frameRatio) / Math.max(photoRatio, frameRatio)
  if (crop <= MAX_CROP) return { kind: 'cover' }
  // Medidas explícitas en píxeles (en vez de objectFit: contain) — Satori las
  // respeta siempre, sin depender de cómo resuelva objectFit.
  return photoRatio < frameRatio
    ? { kind: 'whole', width: Math.round(frameH * photoRatio), height: frameH }
    : { kind: 'whole', width: frameW, height: Math.round(frameW / photoRatio) }
}

// Misma filosofía que instagramStory/template.tsx: 100% flexbox, un solo
// flujo en columna, el pie de página se ancla al fondo con marginTop: 'auto'
// en vez de calcular posiciones — así nada puede quedar superpuesto. Los
// tamaños vienen de `layout` (story o post, ver layout.ts) en vez de
// constantes fijas, para poder generar ambos formatos con un solo template.
export function buildShareCardElement({ title, brand, priceLabel, size, photo, logoDataUri, badgeLabel, siteLabel, layout }: ShareCardProps) {
  const {
    CANVAS_WIDTH, CANVAS_HEIGHT, BG_COLOR, MARGIN_X, MARGIN_TOP, MARGIN_BOTTOM, CONTENT_WIDTH,
    LOGO_WIDTH, LOGO_HEIGHT, GAP_AFTER_LOGO, PHOTO_HEIGHT, PHOTO_BG, GAP_AFTER_PHOTO,
    BRAND_FONT_SIZE, BRAND_COLOR, BRAND_LETTER_SPACING,
    TITLE_FONT_SIZE, TITLE_COLOR, TITLE_LINE_HEIGHT, TITLE_MARGIN_TOP,
    PRICE_FONT_SIZE, PRICE_COLOR, PRICE_MARGIN_TOP,
    SIZE_FONT_SIZE, SIZE_COLOR, SIZE_MARGIN_TOP,
    BADGE_FONT_SIZE, BADGE_COLOR, BADGE_BG, BADGE_MARGIN_TOP,
    FOOTER_FONT_SIZE, FOOTER_COLOR, FOOTER_LETTER_SPACING,
    INFO_INLINE,
  } = layout

  const fit = photo ? photoFit(photo, CONTENT_WIDTH, PHOTO_HEIGHT) : null

  const brandEl = brand && (
    <div
      style={{
        display: 'flex',
        fontSize: BRAND_FONT_SIZE,
        fontWeight: 600,
        color: BRAND_COLOR,
        letterSpacing: BRAND_LETTER_SPACING,
        textTransform: 'uppercase',
        overflow: 'hidden',
        whiteSpace: 'nowrap',
      }}
    >
      {brand}
    </div>
  )

  const titleEl = (
    <div
      style={{
        display: '-webkit-box',
        WebkitBoxOrient: 'vertical',
        WebkitLineClamp: INFO_INLINE ? 1 : 2,
        overflow: 'hidden',
        marginTop: brand ? TITLE_MARGIN_TOP : 0,
        fontFamily: 'Noto Serif',
        fontWeight: 600,
        fontSize: TITLE_FONT_SIZE,
        lineHeight: TITLE_LINE_HEIGHT,
        color: TITLE_COLOR,
      }}
    >
      {title}
    </div>
  )

  const priceEl = (
    <div style={{ display: 'flex', marginTop: PRICE_MARGIN_TOP, fontSize: PRICE_FONT_SIZE, fontWeight: 600, color: PRICE_COLOR }}>
      {priceLabel}
    </div>
  )

  const sizeEl = size && (
    <div style={{ display: 'flex', marginTop: SIZE_MARGIN_TOP, fontSize: SIZE_FONT_SIZE, fontWeight: 500, color: SIZE_COLOR }}>
      {`Talla ${size}`}
    </div>
  )

  const badgeStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '14px 24px',
    borderRadius: 999,
    backgroundColor: BADGE_BG,
    fontSize: BADGE_FONT_SIZE,
    fontWeight: 600,
    color: BADGE_COLOR,
    letterSpacing: '2px',
    textTransform: 'uppercase' as const,
  }

  return (
    <div
      style={{
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        display: 'flex',
        flexDirection: 'column',
        backgroundColor: BG_COLOR,
        paddingLeft: MARGIN_X,
        paddingRight: MARGIN_X,
        paddingTop: MARGIN_TOP,
        paddingBottom: MARGIN_BOTTOM,
        fontFamily: 'Assistant',
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoDataUri} width={LOGO_WIDTH} height={LOGO_HEIGHT} style={{ objectFit: 'contain', alignSelf: 'center' }} alt="" />

      <div
        style={{
          width: CONTENT_WIDTH,
          height: PHOTO_HEIGHT,
          marginTop: GAP_AFTER_LOGO,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          overflow: 'hidden',
          borderRadius: 20,
          backgroundColor: PHOTO_BG,
        }}
      >
        {photo && fit?.kind === 'product' && (
          <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 48 }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.dataUri} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} alt="" />
          </div>
        )}
        {photo && fit?.kind === 'cover' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.dataUri} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
        )}
        {photo && fit?.kind === 'whole' && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo.dataUri} width={fit.width} height={fit.height} alt="" />
        )}
        {INFO_INLINE && badgeLabel && (
          <div style={{ ...badgeStyle, position: 'absolute', top: 24, left: 24 }}>{`🌎 ${badgeLabel}`}</div>
        )}
      </div>

      {INFO_INLINE ? (
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 32, width: CONTENT_WIDTH, marginTop: GAP_AFTER_PHOTO }}>
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minWidth: 0 }}>
            {brandEl}
            {titleEl}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', flexShrink: 0 }}>
            {priceEl}
            {sizeEl}
          </div>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', width: CONTENT_WIDTH, marginTop: GAP_AFTER_PHOTO }}>
          {brandEl}
          {titleEl}
          {priceEl}
          {sizeEl}
          {badgeLabel && (
            <div style={{ ...badgeStyle, alignSelf: 'flex-start', marginTop: BADGE_MARGIN_TOP }}>{`🌎 ${badgeLabel}`}</div>
          )}
        </div>
      )}

      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          width: '100%',
          marginTop: 'auto',
          fontSize: FOOTER_FONT_SIZE,
          fontWeight: 500,
          color: FOOTER_COLOR,
          letterSpacing: FOOTER_LETTER_SPACING,
        }}
      >
        {siteLabel}
      </div>
    </div>
  )
}
