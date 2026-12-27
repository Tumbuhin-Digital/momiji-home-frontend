"use client"

import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { hasUSAddress } from "@/components/features/settings/warehouse-form"
import { useShopifyLocations } from "@/hooks/use-settings"

import type { WarehouseField } from "@/components/features/settings/warehouse-form"

const NOT_CONNECTED = "none"

type ShopifyLocationFieldProps = {
  id: string
  value: string
  takenLocationIds: string[]
  disabled: boolean
  onChange: (field: WarehouseField, value: string) => void
}

export function ShopifyLocationField({
  id,
  value,
  takenLocationIds,
  disabled,
  onChange,
}: ShopifyLocationFieldProps) {
  const { data: locations, isLoading, isError } = useShopifyLocations()
  const selected = locations?.find((location) => location.id === value)

  const items = [
    { value: NOT_CONNECTED, label: "Not connected", disabled: false },
    ...(locations ?? []).map((location) => {
      const isTaken = takenLocationIds.includes(location.id)
      return {
        value: location.id,
        label: isTaken
          ? `${location.name} (used by the other warehouse)`
          : location.name,
        disabled: isTaken,
      }
    }),
  ]
  // Keep a saved location visible when the list is missing it or did not load.
  if (value && !selected) {
    items.push({
      value,
      label: isLoading
        ? "Loading..."
        : isError
          ? "Connected location"
          : "Connected location (no longer active in Shopify)",
      disabled: false,
    })
  }

  const handleChange = (next: string | null) => {
    if (!next) return
    onChange("shopifyLocationId", next === NOT_CONNECTED ? "" : next)

    const location = locations?.find((item) => item.id === next)
    if (!location || !hasUSAddress(location)) return
    onChange("name", location.name)
    onChange("address1", location.address1)
    onChange("city", location.city)
    onChange("state", location.state)
    onChange("zip", location.zip)
    onChange("country", location.country)
    if (location.phone) onChange("phone", location.phone)
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>Shopify location</Label>
      <Select
        value={value || NOT_CONNECTED}
        onValueChange={handleChange}
        disabled={disabled || !locations}
        items={items}
      >
        <SelectTrigger id={id} className="min-w-0">
          <SelectValue />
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
      <p className="text-sm text-alternate/70">
        Choosing a location fills in its address below. Pre-order stock for
        this warehouse is taken from it.
      </p>
      {isError && (
        <p className="text-sm text-red-700">
          Shopify locations could not be loaded. The saved location is kept.
        </p>
      )}
      {selected && !hasUSAddress(selected) && (
        <p className="text-sm text-amber-700">
          This location has no complete US address in Shopify. Enter the
          address below.
        </p>
      )}
    </div>
  )
}
