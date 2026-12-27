export interface ShippingRate {
  baseCost: string
  bufferAmount: string
  cost: string
  currency: string
  deliveryDays: number
  label: string
  serviceCode: string
  shipments?: number
  origins?: string[]
}
