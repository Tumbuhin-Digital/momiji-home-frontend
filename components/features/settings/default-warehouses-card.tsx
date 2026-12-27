"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { WAREHOUSE_LABELS } from "@/components/features/settings/warehouse-form"

import type { WarehouseCode, WarehouseSegment } from "@/types/settings"

const FIELDS: { segment: WarehouseSegment; label: string; help: string }[] = [
  {
    segment: "pre_order",
    label: "Pre-orders ship from",
    help: "Also used for ship-later orders.",
  },
  {
    segment: "ship_ready",
    label: "Ship-ready orders ship from",
    help: "Used when both warehouses have the stock. Otherwise items ship from the warehouse that has them.",
  },
]

type DefaultWarehousesCardProps = {
  values: Partial<Record<WarehouseSegment, WarehouseCode>>
  options: { code: WarehouseCode; name: string; isComplete: boolean }[]
  disabled: boolean
  onChange: (segment: WarehouseSegment, code: WarehouseCode) => void
}

export function DefaultWarehousesCard({
  values,
  options,
  disabled,
  onChange,
}: DefaultWarehousesCardProps) {
  const items = options.map(({ code, name, isComplete }) => ({
    value: code,
    label: `${WAREHOUSE_LABELS[code]}${name.trim() ? ` (${name.trim()})` : ""}${
      isComplete ? "" : " - address incomplete"
    }`,
    disabled: !isComplete,
  }))

  return (
    <Card className="rounded-xl border-neutral-200 shadow-sm">
      <CardContent className="space-y-5 p-6">
        <div className="space-y-1">
          <h2 className="text-lg font-medium text-alternate">
            Default warehouses
          </h2>
          <p className="text-sm text-alternate/70">
            Changes apply to new orders only. Existing orders keep their
            warehouse.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {FIELDS.map(({ segment, label, help }) => {
            const id = `default-${segment}`
            return (
              <div key={segment} className="space-y-2">
                <Label htmlFor={id}>{label}</Label>
                <Select
                  value={values[segment] ?? null}
                  onValueChange={(code) => {
                    if (code) onChange(segment, code)
                  }}
                  disabled={disabled}
                  items={items}
                >
                  <SelectTrigger id={id} className="min-w-0">
                    <SelectValue placeholder="Select warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    {items.map((item) => (
                      <SelectItem
                        key={item.value}
                        value={item.value}
                        disabled={item.disabled}
                      >
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-sm text-alternate/70">{help}</p>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}
