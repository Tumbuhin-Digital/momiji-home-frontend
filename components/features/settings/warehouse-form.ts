import type {
  ShopifyLocation,
  UpdateWarehouseInput,
  Warehouse,
  WarehouseCode,
} from "@/types/settings"

export type WarehouseField = keyof UpdateWarehouseInput
export type WarehouseForm = Record<WarehouseField, string>

export const WAREHOUSE_LABELS: Record<WarehouseCode, string> = {
  east: "East Coast",
  west: "West Coast",
}

const REQUIRED_FIELDS: [WarehouseField, string][] = [
  ["name", "Name"],
  ["address1", "Street address"],
  ["city", "City"],
  ["state", "State"],
  ["zip", "ZIP code"],
]

export function warehouseFieldId(code: WarehouseCode, field: WarehouseField) {
  return `${code}-${field}`
}

export function hasCompleteAddress(
  warehouse: Pick<Warehouse, "address1" | "city" | "state" | "zip">
): boolean {
  return [
    warehouse.address1,
    warehouse.city,
    warehouse.state,
    warehouse.zip,
  ].every((value) => value.trim() !== "")
}

export function toWarehouseForm(warehouse: Warehouse): WarehouseForm {
  return {
    name: warehouse.name,
    phone: warehouse.phone,
    address1: warehouse.address1,
    city: warehouse.city,
    state: warehouse.state,
    zip: warehouse.zip,
    country: warehouse.country || "US",
    shipstationWarehouseId: warehouse.shipstationWarehouseId ?? "",
    groundServiceCode: warehouse.groundServiceCode ?? "",
    shopifyLocationId: warehouse.shopifyLocationId ?? "",
  }
}

export function toWarehouseInput(form: WarehouseForm): UpdateWarehouseInput {
  return {
    name: form.name.trim(),
    phone: form.phone.trim(),
    address1: form.address1.trim(),
    city: form.city.trim(),
    state: form.state.trim(),
    zip: form.zip.trim(),
    country: form.country.trim() || "US",
    shipstationWarehouseId: form.shipstationWarehouseId.trim() || null,
    groundServiceCode: form.groundServiceCode.trim() || null,
    shopifyLocationId: form.shopifyLocationId || null,
  }
}

/** Rates need a US address, so any other address is left for the admin to enter. */
export function hasUSAddress(location: ShopifyLocation): boolean {
  return (
    location.country === "US" &&
    [location.address1, location.city, location.state, location.zip].every(
      (value) => value.trim() !== ""
    )
  )
}

/** Errors keyed by field, in the order the fields appear on screen. */
export function validateWarehouse(
  form: WarehouseForm
): Partial<Record<WarehouseField, string>> {
  const errors: Partial<Record<WarehouseField, string>> = {}
  for (const [field, label] of REQUIRED_FIELDS) {
    if (!form[field].trim()) errors[field] = `${label} is required`
  }
  if (!errors.zip && form.zip.trim().length < 5) {
    errors.zip = "ZIP code must be at least 5 characters"
  }
  return errors
}
