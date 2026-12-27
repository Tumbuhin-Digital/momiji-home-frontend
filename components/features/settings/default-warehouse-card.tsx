"use client"

import { toastManager } from "@/components/ui/toast"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { useSetDefaultWarehouse } from "@/hooks/use-settings"

import type { Warehouse } from "@/types/settings"

function hasCompleteAddress(warehouse: Warehouse): boolean {
  return [
    warehouse.address1,
    warehouse.city,
    warehouse.state,
    warehouse.zip,
  ].every((value) => value.trim() !== "")
}

function optionLabel(warehouse: Warehouse): string {
  const coast = warehouse.code === "east" ? "East Coast" : "West Coast"
  return warehouse.name ? `${coast} (${warehouse.name})` : coast
}

export function DefaultWarehouseCard({
  warehouses,
}: {
  warehouses: Warehouse[]
}) {
  const setDefault = useSetDefaultWarehouse()
  const current = warehouses.find((warehouse) => warehouse.isDefault)
  const incomplete = warehouses.filter(
    (warehouse) => !hasCompleteAddress(warehouse)
  )

  const handleChange = async (code: string | null) => {
    const next = warehouses.find((warehouse) => warehouse.code === code)
    if (!next || next.code === current?.code) return

    try {
      await setDefault.mutateAsync(next.code)
      toastManager.add({
        title: "Saved",
        description: `New pre-orders now ship from ${optionLabel(next)}`,
        type: "success",
      })
    } catch (error: unknown) {
      const message = (
        error as { response?: { data?: { message?: string } } }
      )?.response?.data?.message
      toastManager.add({
        title: "Error",
        description: message || "Failed to change the default warehouse",
        type: "error",
      })
    }
  }

  return (
    <Card className="max-w-3xl rounded-xl border-neutral-200 shadow-sm">
      <CardContent className="space-y-2 p-6">
        <Label htmlFor="default-warehouse">Default pre-order warehouse</Label>
        <Select
          value={current?.code ?? null}
          onValueChange={handleChange}
          disabled={setDefault.isPending}
          items={warehouses.map((warehouse) => ({
            value: warehouse.code,
            label: optionLabel(warehouse),
          }))}
        >
          <SelectTrigger id="default-warehouse">
            <SelectValue placeholder="Select warehouse" />
          </SelectTrigger>
          <SelectContent>
            {warehouses.map((warehouse) => (
              <SelectItem
                key={warehouse.code}
                value={warehouse.code}
                disabled={!hasCompleteAddress(warehouse)}
              >
                {optionLabel(warehouse)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <p className="text-sm text-alternate/70">
          Pre-orders and ship-later orders ship from here. A change applies to
          new checkouts only; existing orders keep their warehouse.
        </p>
        {incomplete.length > 0 && (
          <p className="text-sm text-amber-700">
            Complete the address of{" "}
            {incomplete.map((warehouse) => optionLabel(warehouse)).join(", ")}{" "}
            below before making it the default.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
