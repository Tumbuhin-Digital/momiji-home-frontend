export type WarehouseCode = "east" | "west"

export const WAREHOUSE_ITEMS: { value: WarehouseCode; label: string }[] = [
  { value: "east", label: "East Coast 3PL" },
  { value: "west", label: "West Coast 3PL" },
]

export function warehouseLabel(code?: WarehouseCode | string): string {
  if (code === "west") return "West Coast 3PL"
  return "East Coast 3PL"
}
