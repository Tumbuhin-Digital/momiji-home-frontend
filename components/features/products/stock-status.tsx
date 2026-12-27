"use client"

import { DropdownMenuItem } from "@/components/ui/dropdown-menu"

import { WAREHOUSE_ITEMS } from "@/lib/warehouse"

import type {
  ProductCategory,
  StockLevels,
  VariantStock,
} from "@/types/products"

/** Status choices for products whose status follows stock. */
export function AutomaticStatusItems({
  onSelect,
}: {
  onSelect: (status: "automatic" | "inactive") => void
}) {
  return (
    <>
      <DropdownMenuItem onClick={() => onSelect("automatic")}>
        <div className="flex items-center gap-2">
          <div className="size-2.5 rounded-full bg-[#0088FF]" />
          Automatic
        </div>
      </DropdownMenuItem>
      <DropdownMenuItem onClick={() => onSelect("inactive")}>
        <div className="flex items-center gap-2">
          <div className="size-2.5 rounded-full bg-[#FF383C]" />
          Inactive
        </div>
      </DropdownMenuItem>
    </>
  )
}

function sumStock(levels: VariantStock[]) {
  return levels.reduce(
    (sum, level) => ({
      shopify: sum.shopify + level.shopify,
      reserved: sum.reserved + level.reserved,
      free: sum.free + level.free,
    }),
    { shopify: 0, reserved: 0, free: 0 }
  )
}

/** Stock with the numbers behind it: in Shopify, on pre-order, per warehouse. */
export function StockCell({
  display,
  category,
  variantIds,
  stockLevels,
}: {
  display: string
  category: ProductCategory | "mixed"
  variantIds: string[]
  stockLevels?: StockLevels
}) {
  const levels = variantIds
    .map((id) => stockLevels?.variants[id])
    .filter((level): level is VariantStock => Boolean(level))
  if (levels.length === 0) return display

  const total = sumStock(levels)
  const isSingle = variantIds.length === 1
  const next = levels[0].status === "ship_ready" ? "ship-ready" : "pre-order"
  const wouldChange =
    stockLevels?.mode === "dry_run" &&
    isSingle &&
    category !== "inactive" &&
    category !== next

  return (
    <div className="space-y-0.5">
      <p>{stockLevels?.active ? total.free : display}</p>
      <p className="text-xs font-normal whitespace-nowrap text-slate-500">
        Shopify {total.shopify} · Pre-ordered {total.reserved}
        {!stockLevels?.active && ` · Free ${total.free}`}
      </p>
      {isSingle && total.shopify !== 0 && (
        <p className="text-xs font-normal whitespace-nowrap text-slate-500">
          {WAREHOUSE_ITEMS.map(({ value, label }) => {
            const level = levels[0].warehouses[value]
            return `${label.split(" ")[0]} ${level?.shopify ?? 0}`
          }).join(" · ")}
        </p>
      )}
      {wouldChange && (
        <p className="text-xs font-normal whitespace-nowrap text-amber-700">
          Would become {next === "ship-ready" ? "Ship Ready" : "Pre-Order"}
        </p>
      )}
    </div>
  )
}
