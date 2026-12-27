export interface ShippingRateDto {
  base_cost: string
  buffer_amount: string
  cost: string
  currency: string
  delivery_days: number
  label: string
  service_code: string
  /** Shipments the cost covers; ship-ready rates only. */
  shipments?: number
  /** Warehouses the shipments leave from; admins only. */
  origins?: string[]
}

export interface ShippingRatesRequest {
  address1?: string
  city?: string
  country?: string
  name?: string
  phone?: string
  state?: string
  zip: string
  segment?: "ship_ready" | "pre_order"
  origin?: "east" | "west"
  line_items?: Array<{
    variant_id: string
    quantity: number
  }>
}

export interface ValidateAddressRequest {
  city: string
  country: string
  state: string
  zip: string
}
