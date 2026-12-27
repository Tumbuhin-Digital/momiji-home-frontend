export interface CheckoutNotes {
  dueNowNote: string
  dueLaterNote: string
  preOrderShippingNote: string
  storeClosed: boolean
  storeClosedMessage: string
}

export interface UpdateCheckoutNotesInput {
  dueNowNote: string
  dueLaterNote: string
  preOrderShippingNote: string
  storeClosed: boolean
  storeClosedMessage: string
}

export type WarehouseCode = "east" | "west"

export interface Warehouse {
  code: WarehouseCode
  name: string
  phone: string
  address1: string
  city: string
  state: string
  zip: string
  country: string
  shipstationWarehouseId?: string | null
  groundServiceCode?: string | null
  shopifyLocationId?: string | null
  isDefault: boolean
}

export interface ShopifyLocation {
  id: string
  name: string
  isPrimary: boolean
  phone: string
  address1: string
  city: string
  state: string
  zip: string
  country: string
}

export interface UpdateWarehouseInput {
  name: string
  phone: string
  address1: string
  city: string
  state: string
  zip: string
  country: string
  shipstationWarehouseId?: string | null
  groundServiceCode?: string | null
  shopifyLocationId?: string | null
}
