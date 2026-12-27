"use client"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import { ShopifyLocationField } from "@/components/features/settings/shopify-location-field"
import {
  hasCompleteAddress,
  WAREHOUSE_LABELS,
  warehouseFieldId,
} from "@/components/features/settings/warehouse-form"
import { US_STATES_LIST } from "@/constants/states"
import { cn } from "@/lib/utils"

import type {
  WarehouseField,
  WarehouseForm,
} from "@/components/features/settings/warehouse-form"
import type { Warehouse } from "@/types/settings"
import type { ReactNode } from "react"

type WarehouseCardProps = {
  warehouse: Warehouse
  form: WarehouseForm
  errors: Partial<Record<WarehouseField, string>>
  isOpen: boolean
  /** Shopify locations already used by the other warehouse, saved or not. */
  takenLocationIds: string[]
  disabled: boolean
  onToggle: () => void
  onMakeDefault: () => void
  onChange: (field: WarehouseField, value: string) => void
}

export function WarehouseCard({
  warehouse,
  form,
  errors,
  isOpen,
  takenLocationIds,
  disabled,
  onToggle,
  onMakeDefault,
  onChange,
}: WarehouseCardProps) {
  const title = WAREHOUSE_LABELS[warehouse.code]
  const isComplete = hasCompleteAddress(warehouse)
  const formId = `${warehouse.code}-form`
  const address = [
    warehouse.address1,
    warehouse.city,
    [warehouse.state, warehouse.zip].filter(Boolean).join(" "),
    warehouse.country,
  ]
    .filter(Boolean)
    .join(", ")

  const renderField = (
    field: WarehouseField,
    label: string,
    className: string,
    control?: ReactNode,
    placeholder?: string
  ) => {
    const id = warehouseFieldId(warehouse.code, field)
    const error = errors[field]
    return (
      <div className={cn("space-y-2", className)}>
        <Label htmlFor={id}>{label}</Label>
        {control ?? (
          <Input
            id={id}
            value={form[field]}
            onChange={(e) => onChange(field, e.target.value)}
            disabled={disabled}
            placeholder={placeholder}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${id}-error` : undefined}
          />
        )}
        {error && (
          <p id={`${id}-error`} className="text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    )
  }

  return (
    <Card className="rounded-xl border-neutral-200 shadow-sm">
      <CardContent className="space-y-5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-medium text-alternate">{title}</h2>
            {warehouse.isDefault && (
              <Badge variant="secondary" size="lg">
                Pre-order default
              </Badge>
            )}
            {!isComplete && (
              <Badge size="lg" className="bg-amber-50 text-amber-700">
                Address incomplete
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {!warehouse.isDefault && isComplete && (
              <Button
                type="button"
                variant="outline"
                disabled={disabled}
                onClick={onMakeDefault}
              >
                Make default
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              aria-expanded={isOpen}
              aria-controls={formId}
              aria-label={`${isOpen ? "Collapse" : "Edit"} ${title}`}
              disabled={disabled}
              onClick={onToggle}
            >
              {isOpen ? "Collapse" : isComplete ? "Edit" : "Complete address"}
            </Button>
          </div>
        </div>

        {!isOpen && (
          <div className="space-y-1 text-sm wrap-anywhere text-alternate/70">
            <p className="text-alternate">{warehouse.name}</p>
            <p>{address}</p>
            {warehouse.phone && <p>{warehouse.phone}</p>}
            {!warehouse.shopifyLocationId && (
              <p className="pt-2">Not connected to a Shopify location.</p>
            )}
            {!isComplete && !warehouse.isDefault && (
              <p className="pt-2 text-amber-700">
                Complete the address before making this the default.
              </p>
            )}
          </div>
        )}

        <div id={formId} hidden={!isOpen} className="space-y-6">
          {isOpen && (
            <>
              <ShopifyLocationField
                id={warehouseFieldId(warehouse.code, "shopifyLocationId")}
                value={form.shopifyLocationId}
                takenLocationIds={takenLocationIds}
                disabled={disabled}
                onChange={onChange}
              />

              <fieldset className="grid gap-4 sm:grid-cols-6">
                <legend className="mb-3 font-medium text-alternate">
                  Ship-from address
                </legend>
                {renderField("name", "Name", "sm:col-span-3")}
                {renderField("phone", "Phone", "sm:col-span-3")}
                {renderField("address1", "Street address", "sm:col-span-6")}
                {renderField("city", "City", "sm:col-span-2")}
                {renderField(
                  "state",
                  "State",
                  "sm:col-span-2",
                  <Select
                    value={form.state}
                    onValueChange={(value) => {
                      if (value) onChange("state", value)
                    }}
                    disabled={disabled}
                    items={US_STATES_LIST}
                  >
                    <SelectTrigger
                      id={warehouseFieldId(warehouse.code, "state")}
                      aria-invalid={errors.state ? true : undefined}
                      className="min-w-0"
                    >
                      <SelectValue placeholder="Select state" />
                    </SelectTrigger>
                    <SelectContent>
                      {US_STATES_LIST.map((state) => (
                        <SelectItem key={state.value} value={state.value}>
                          {state.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
                {renderField("zip", "ZIP code", "sm:col-span-2")}
                {renderField("country", "Country", "sm:col-span-2")}
              </fieldset>

              <fieldset className="grid gap-4 border-t border-neutral-200 pt-5 sm:grid-cols-2">
                <legend className="sr-only">ShipStation</legend>
                <p className="font-medium text-alternate sm:col-span-2">
                  ShipStation{" "}
                  <span className="font-normal text-alternate/70">
                    (optional)
                  </span>
                </p>
                {renderField("shipstationWarehouseId", "Warehouse ID", "")}
                {renderField(
                  "groundServiceCode",
                  "Ground service code",
                  "",
                  undefined,
                  "e.g. ups_ground"
                )}
              </fieldset>
            </>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
