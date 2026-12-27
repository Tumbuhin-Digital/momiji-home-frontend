export interface CheckoutNotesDto {
  due_now_note: string
  due_later_note: string
  preorder_shipping_note: string
  store_closed: boolean
  store_closed_message: string
}

export interface UpdateCheckoutNotesDto {
  due_now_note: string
  due_later_note: string
  preorder_shipping_note: string
  store_closed: boolean
  store_closed_message: string
}

export interface WarehouseDto {
  code: "east" | "west"
  name: string
  phone: string
  address1: string
  city: string
  state: string
  zip: string
  country: string
  shipstation_warehouse_id?: string | null
  ground_service_code?: string | null
  shopify_location_id?: string | null
  is_default: boolean
  is_ship_ready_default: boolean
}

export interface ShopifyLocationListDto {
  locations: {
    id: string
    name: string
    is_primary: boolean
    phone: string
    address1: string
    city: string
    state: string
    zip: string
    country: string
  }[]
}

export interface WarehouseListDto {
  warehouses: WarehouseDto[]
}

export interface UpdateWarehouseDto {
  name: string
  phone: string
  address1: string
  city: string
  state: string
  zip: string
  country: string
  shipstation_warehouse_id?: string | null
  ground_service_code?: string | null
  /** Empty string disconnects the warehouse. */
  shopify_location_id: string
}
