export type ListingCategory = 'mujer' | 'hombre' | 'ninos' | 'unisex'
export type ListingCondition = 'nuevo_con_etiquetas' | 'nuevo_sin_etiquetas' | 'muy_bueno' | 'bueno' | 'satisfactorio'
export type ListingColor =
  | 'negro' | 'gris' | 'blanco' | 'crema' | 'beige' | 'naranja_pastel' | 'naranja' | 'coral'
  | 'rojo' | 'burdeos' | 'rosa' | 'rosa_palido' | 'morado' | 'lila' | 'azul_claro' | 'azul'
  | 'azul_marino' | 'turquesa' | 'menta' | 'verde' | 'verde_oscuro' | 'caqui' | 'marron'
  | 'amarillo' | 'plateado' | 'dorado' | 'varios' | 'transparente'
export type ListingShippingSize = 'pequeno' | 'mediano' | 'grande'
export type ListingStatus = 'active' | 'sold' | 'paused'
export type OrderStatus = 'pending_payment' | 'paid' | 'shipped' | 'delivered' | 'completed' | 'disputed' | 'cancelled' | 'return_pending'
export type OfferStatus = 'pending' | 'accepted' | 'rejected' | 'countered' | 'expired' | 'cancelled'
export type OfferProposedBy = 'buyer' | 'seller'

// Saldo B-Dress (wallet) — ver src/lib/wallet.ts. wallet_transactions es el
// ledger (fuente de verdad); wallet_accounts es solo un saldo cacheado.
export type WalletTransactionType =
  | 'sale_pending' | 'sale_release' | 'sale_reversal'
  | 'withdrawal_hold' | 'withdrawal_completed' | 'withdrawal_cancelled'
  | 'marketplace_purchase' | 'marketplace_purchase_hold'
  | 'marketplace_purchase_cancelled' | 'marketplace_purchase_refund'
  | 'giftcard_redemption' | 'admin_credit' | 'admin_debit'
  | 'referral_bonus'
  | 'promo_purchase_hold' | 'promo_purchase_completed'
  | 'promo_purchase_cancelled' | 'promo_purchase_refund'
  | 'admin_promo_credit' | 'admin_promo_debit'

// Referidos — ver src/lib/referrals.ts. referred_user_id es unique (una
// referida solo puede tener un referrer). El bono (Crédito B-Dress,
// promocional — nunca transferible) se acredita vía cron/referral-rewards,
// no en el momento de calificar.
export type ReferralStatus = 'registered' | 'qualified' | 'rewarded' | 'rejected'
export interface Referral {
  id: string
  referrer_user_id: string
  referred_user_id: string
  referral_code: string
  status: ReferralStatus
  qualified_at: string | null
  rewarded_at: string | null
  reward_transaction_id: string | null
  created_at: string
  referred?: { name: string; email: string; created_at: string }
  referrer?: { name: string; email: string }
}

// Retiros — ver src/lib/wallet.ts (recordWithdrawalHold/Completed/Cancelled)
// y src/lib/bankAccounts.ts.
export type WithdrawalStatus = 'pending' | 'processing' | 'completed' | 'rejected'
export type BankAccountType = 'checking' | 'savings' | 'vista' | 'rut'

// Selección internacional (prendas por encargo desde Vinted u otra
// plataforma internacional) — ver src/lib/international/.
export type SourceType = 'local' | 'international_on_demand'
export type SourcePlatform = 'vinted' | 'depop' | 'manual' | 'other'
export type SourceStatus = 'available' | 'pending_verification' | 'purchased' | 'unavailable'
export type InternationalStatus =
  | 'awaiting_source_verification' | 'source_confirmed' | 'source_purchase_pending' | 'source_purchased'
  | 'source_unavailable' | 'received_at_foreign_hub' | 'international_transit' | 'customs_processing'
  | 'received_in_chile' | 'quality_check' | 'national_shipping_pending' | 'nationally_shipped' | 'delivered'
  | 'cancellation_pending' | 'refund_pending' | 'refunded'

export interface Profile {
  id: string
  email: string
  name: string
  legal_name: string | null
  avatar_url: string | null
  city: string | null
  bio: string | null
  phone: string | null
  address: string | null
  comuna: string | null
  referral_code: string | null
  vacation_mode: boolean
  deprioritized: boolean
  created_at: string
}

export interface Listing {
  id: string
  seller_id: string
  title: string
  description: string
  category: ListingCategory
  subcategory: string
  size: string
  brand: string
  // Fuente de verdad de la marca — nullable a propósito mientras se
  // completa el backfill (ver src/lib/brands.ts). `brand` (texto) se
  // mantiene por compatibilidad, pero deja de ser la identidad real de la
  // marca apenas brand_id está asignado.
  brand_id: string | null
  condition: ListingCondition
  colors: ListingColor[]
  shipping_size: ListingShippingSize
  price: number
  photos: string[]
  status: ListingStatus
  created_at: string
  bumped_at: string
  seller_deprioritized: boolean
  featured_until: string | null
  view_count: number
  quality_score: number | null
  quality_reason: string | null
  quality_scored_at: string | null
  home_boosted: boolean
  boost_reminder_sent_at: string | null
  product_category: string | null
  product_type: string | null
  length: string | null
  occasion: string[]
  season: string | null
  style: string | null
  material: string | null
  pending_review: boolean
  source_type: SourceType
  international_lead_time_min_days: number | null
  international_lead_time_max_days: number | null
  international_shipping_notes: string | null
  seller?: Profile
  brand_ref?: Brand | null
}

// Marca canónica — ver supabase/migrations/20260807000000_brand_canonical_model.sql
// y src/lib/brands.ts. `normalized_name` no es accent-insensitive a propósito
// (ver ese archivo) — nunca se usa para fusionar automáticamente.
export interface Brand {
  id: string
  display_name: string
  slug: string
  normalized_name: string
  created_at: string
  updated_at: string
}

export interface BrandAlias {
  id: string
  brand_id: string
  alias: string
  normalized_alias: string
  created_at: string
}

// Datos administrativos/sensibles de un listing internacional — 1:1 con
// Listing por listing_id. Nunca se expone en una respuesta pública ni en
// un componente cliente que no sea del panel admin.
export interface ListingSourcing {
  listing_id: string
  source_platform: SourcePlatform
  source_url: string | null
  source_listing_id: string | null
  source_original_price: number | null
  source_original_currency: string | null
  source_last_verified_at: string | null
  source_status: SourceStatus
  international_product_status: InternationalStatus | null
  international_cost_estimate: number | null
  international_customs_estimate: number | null
  international_internal_notes: string | null
  external_seller_name: string | null
  external_location: string | null
  external_purchase_price: number | null
  external_purchase_currency: string | null
  external_purchase_date: string | null
  external_order_reference: string | null
  external_tracking_number: string | null
  external_tracking_url: string | null
  content_authorization_confirmed_by: string | null
  content_authorization_confirmed_at: string | null
  created_at: string
  updated_at: string
}

export interface Order {
  id: string
  listing_id: string
  buyer_id: string
  seller_id: string
  amount: number
  commission: number
  processing_fee: number
  shipping_cost: number
  status: OrderStatus
  tracking_number: string | null
  payment_ref: string | null
  dispute_reason: string | null
  shipping_name: string
  shipping_phone: string
  shipping_address: string
  shipping_address_extra: string
  shipping_comuna: string
  shipping_city: string
  courier_service_code: string | null
  courier_tracking_number: string | null
  courier_barcode: string | null
  label_requested_at: string | null
  label_url: string | null
  label_downloaded_at: string | null
  label_courier: string | null
  label_tracking_number: string | null
  label_uploaded_at: string | null
  return_approved_at: string | null
  return_label_url: string | null
  return_label_courier: string | null
  return_label_tracking_number: string | null
  return_label_uploaded_at: string | null
  return_received_at: string | null
  wallet_amount_applied: number
  wallet_transaction_id: string | null
  promo_amount_applied: number
  promo_transaction_id: string | null
  last_ship_reminder_sent_at: string | null
  paid_at: string | null
  shipped_at: string | null
  confirmed_at: string | null
  completed_at: string | null
  buyer_review_reminded_at: string | null
  seller_review_reminded_at: string | null
  abandoned_recovery_sent_at: string | null
  international_status: InternationalStatus | null
  international_terms_accepted_at: string | null
  international_terms_version: string | null
  international_user_agent: string | null
  delay_notice_sent_at: string | null
  cart_checkout_id: string | null
  created_at: string
  listing?: Listing
  buyer?: Profile
  seller?: Profile
}

export interface WalletAccount {
  id: string
  user_id: string
  available_balance: number
  pending_balance: number
  reserved_balance: number
  promo_balance: number
  created_at: string
  updated_at: string
}

export interface WalletTransaction {
  id: string
  account_id: string
  user_id: string
  type: WalletTransactionType
  pending_delta: number
  available_delta: number
  reserved_delta: number
  promo_delta: number
  order_id: string | null
  listing_id: string | null
  related_transaction_id: string | null
  description: string
  metadata: Record<string, unknown>
  idempotency_key: string | null
  created_by: string | null
  created_at: string
  listing?: { title: string; photos: string[] } | null
}

export interface BankAccount {
  id: string
  user_id: string
  bank: string
  account_type: BankAccountType
  account_number: string
  holder_rut: string
  holder_name: string
  holder_email: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Withdrawal {
  id: string
  user_id: string
  bank_account_id: string | null
  amount: number
  status: WithdrawalStatus
  bank: string
  account_type: BankAccountType
  account_number: string
  holder_rut: string
  holder_name: string
  holder_email: string | null
  hold_transaction_id: string | null
  completion_transaction_id: string | null
  requested_at: string
  processed_at: string | null
  admin_id: string | null
  operation_number: string | null
  receipt_url: string | null
  internal_note: string | null
  created_at: string
  updated_at: string
  user?: { name: string; email: string } | null
}

// Fila del historial de estados internacionales tal como la ve la clienta
// (sin internal_note ni changed_by) — ver /api/orders/[id]/status-history.
export interface OrderStatusHistoryEntry {
  new_status: InternationalStatus
  public_note: string | null
  created_at: string
}

// Fila completa del historial, solo para el panel admin (createAdminClient).
export interface OrderStatusHistoryRecord extends OrderStatusHistoryEntry {
  id: string
  order_id: string
  previous_status: InternationalStatus | null
  changed_by: string | null
  internal_note: string | null
}

export interface Offer {
  id: string
  listing_id: string
  buyer_id: string
  seller_id: string
  original_price: number
  offered_price: number
  proposed_by: OfferProposedBy
  status: OfferStatus
  round: number
  parent_offer_id: string | null
  expires_at: string
  accepted_expires_at: string | null
  created_at: string
  listing?: Listing
  buyer?: Profile
  seller?: Profile
}

export interface Favorite {
  id: string
  user_id: string
  listing_id: string
  created_at: string
  listing?: Listing
}

export interface CartItem {
  id: string
  user_id: string
  listing_id: string
  created_at: string
  listing?: Listing
}

export interface Message {
  id: string
  sender_id: string
  receiver_id: string
  listing_id: string
  content: string
  read_at: string | null
  created_at: string
  sender?: Profile
  receiver?: Profile
  listing?: Listing
}

export interface Review {
  id: string
  reviewer_id: string
  reviewed_id: string
  order_id: string
  rating: number
  comment: string | null
  created_at: string
  reviewer?: Profile
}

export interface Follow {
  id: string
  follower_id: string
  followed_id: string
  created_at: string
}

export interface SavedSearch {
  id: string
  user_id: string
  label: string | null
  params: string
  created_at: string
}

export type NotificationType = 'new_listing' | 'offer_received' | 'offer_accepted' | 'offer_rejected' | 'offer_countered' | 'referral_bonus' | 'sale_paid' | 'label_requested' | 'withdrawal_requested' | 'new_message'

export interface Notification {
  id: string
  user_id: string
  type: NotificationType
  actor_id: string
  listing_id: string | null
  read_at: string | null
  created_at: string
  actor?: Profile
  listing?: Listing
}
