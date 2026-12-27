"use client"

import { useState } from "react"

import { ChevronDown, ChevronUp, Loader2 } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectItem,
  SelectPrimitive,
  selectTriggerVariants,
} from "@/components/ui/select"
import { cn, formatCurrency } from "@/lib/utils"
import { warehouseLabel as originLabel } from "@/lib/warehouse"

import type { ShippingRate } from "@/types/shipping"

export type WarehouseCode = "east" | "west"

const WAREHOUSE_OPTIONS: { value: WarehouseCode; label: string }[] = [
  { value: "east", label: "East Coast 3PL" },
  { value: "west", label: "West Coast 3PL" },
]

export const LTL_SHIPPING_MESSAGE =
  "Shipping cost will be calculated by our team and collected with the final payment"

type CheckoutShippingSegmentProps = {
  title: string
  description?: string
  batchLabel: string
  locked?: boolean
  /** Customers do not choose or see the warehouse. */
  hideWarehouse?: boolean
  /** Undefined while the default warehouse is not known. */
  warehouseValue?: WarehouseCode
  onWarehouseChange?: (value: WarehouseCode) => void
  ratesEnabled: boolean
  isLoading: boolean
  isError?: boolean
  errorMessage?: string
  rates?: ShippingRate[]
  /** Segment contains at least one LTL item */
  hasLtl?: boolean
  /** Every item in the segment is LTL — no auto carrier rate */
  allLtl?: boolean
}

function WarehouseDisplay({
  warehouseLabel,
  batchLabel,
  locked,
  value,
  onChange,
}: {
  warehouseLabel: string
  batchLabel: string
  locked?: boolean
  value?: WarehouseCode
  onChange?: (value: WarehouseCode) => void
}) {
  const [isOpen, setIsOpen] = useState(false)

  if (locked) {
    return (
      <div
        className="flex h-17.5 w-full min-w-0 items-center justify-between rounded border border-black/20 bg-white px-4 py-2"
        aria-label={`Ship-from warehouse: ${warehouseLabel}`}
      >
        <div className="flex min-w-0 flex-col items-start gap-0.5">
          <span className="text-sm font-normal">{warehouseLabel}</span>
          {/* <span className="truncate text-base font-medium text-foreground">
            {batchLabel}
          </span> */}
        </div>
        {/* <ChevronDown
          className="size-4 shrink-0 text-muted-foreground opacity-40"
          aria-hidden
        /> */}
      </div>
    )
  }

  const selectedLabel =
    WAREHOUSE_OPTIONS.find((option) => option.value === value)?.label ??
    "Default warehouse"

  return (
    <Select
      value={value ?? null}
      onOpenChange={setIsOpen}
      onValueChange={(next) => {
        if (next === "east" || next === "west") {
          onChange?.(next)
        }
      }}
    >
      <SelectPrimitive.Trigger
        className={cn(
          selectTriggerVariants(),
          "h-17.5! w-full min-w-0 rounded border border-black/20 bg-white px-4 py-2 font-inter text-base leading-[140%] font-normal shadow-none not-data-disabled:not-focus-visible:not-aria-invalid:not-data-pressed:before:shadow-none [[data-disabled],:focus-visible,[aria-invalid],[data-pressed]]:shadow-none"
        )}
      >
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex min-w-0 flex-col items-start gap-0.5 text-left">
            <span className="text-sm font-normal">{selectedLabel}</span>
            {/* <span className="truncate text-base font-medium text-foreground">
              {batchLabel}
            </span> */}
          </div>
          {isOpen ? (
            <ChevronUp
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          ) : (
            <ChevronDown
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          )}
        </div>
      </SelectPrimitive.Trigger>
      <SelectContent alignItemWithTrigger={false} sideOffset={4}>
        {WAREHOUSE_OPTIONS.map((option) => (
          <SelectItem key={option.value} value={option.value}>
            {option.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function RatesPanel({
  ratesEnabled,
  isLoading,
  isError,
  errorMessage,
  rates,
  hasLtl,
  allLtl,
}: Pick<
  CheckoutShippingSegmentProps,
  | "ratesEnabled"
  | "isLoading"
  | "isError"
  | "errorMessage"
  | "rates"
  | "hasLtl"
  | "allLtl"
>) {
  if (allLtl) {
    return (
      <div className="flex h-17.5 min-w-0 flex-1 items-center rounded border border-black/20 bg-white px-3 py-2 text-left text-xs leading-snug text-[#737373] sm:px-4 sm:text-sm lg:flex-none lg:justify-center lg:text-center">
        {LTL_SHIPPING_MESSAGE}
      </div>
    )
  }

  if (!ratesEnabled) {
    return (
      <div className="flex h-17.5 min-w-0 flex-1 items-center rounded border border-black/20 bg-white px-3 py-2 text-left text-xs leading-snug text-[#737373] sm:px-4 sm:text-sm lg:flex-none lg:justify-center lg:text-center">
        Please enter your delivery address to see available shipping rates.
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex h-17.5 min-w-0 flex-1 items-center justify-center rounded border border-black/20 bg-white px-4 py-2 lg:flex-none">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (isError) {
    return (
      <div className="flex h-17.5 min-w-0 flex-1 items-center rounded border border-red-200 bg-red-50 px-3 py-2 text-left text-xs leading-snug text-red-600 sm:px-4 sm:text-sm lg:flex-none lg:justify-center lg:text-center">
        {errorMessage || "Shipping rates could not be loaded."}
      </div>
    )
  }

  const rate = rates?.[0]
  if (!rate) {
    return (
      <div className="flex h-17.5 min-w-0 flex-1 items-center rounded border border-black/20 bg-white px-3 py-2 text-left text-xs leading-snug text-[#737373] sm:px-4 sm:text-sm lg:flex-none lg:justify-center lg:text-center">
        Please enter your delivery address to see available shipping rates.
      </div>
    )
  }

  return (
    <div className="flex min-h-17.5 min-w-0 flex-1 flex-col justify-center gap-1 rounded border border-black/20 bg-white px-4 py-2 lg:flex-none">
      <div className="flex items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="font-medium text-slate-800">{rate.label}</span>
          {rate.deliveryDays ? (
            <span className="text-sm text-slate-500">
              Estimated Delivery: {rate.deliveryDays} Days
            </span>
          ) : null}
          {(rate.shipments ?? 1) > 1 ? (
            <span className="text-sm text-slate-500">
              Ships in {rate.shipments} separate shipments
            </span>
          ) : null}
        </div>
        <span className="font-medium text-slate-800">
          {rate.cost === "0" || rate.cost === "0.00"
            ? "Free"
            : formatCurrency(parseFloat(rate.cost))}
        </span>
      </div>
      {hasLtl ? (
        <p className="text-xs leading-snug text-[#737373]">
          LTL items: {LTL_SHIPPING_MESSAGE}
        </p>
      ) : null}
    </div>
  )
}

export function CheckoutShippingSegment({
  title,
  description,
  batchLabel,
  locked = false,
  hideWarehouse = false,
  warehouseValue,
  onWarehouseChange,
  ratesEnabled,
  isLoading,
  isError,
  errorMessage,
  rates,
  hasLtl = false,
  allLtl = false,
}: CheckoutShippingSegmentProps) {
  // Ship-ready items ship from where their stock is, which the rate reports.
  const rateOrigins = locked ? (rates?.[0]?.origins ?? []) : []
  const defaultLabel =
    WAREHOUSE_OPTIONS.find((option) => option.value === warehouseValue)
      ?.label ?? "Default warehouse"
  const warehouseLabel =
    rateOrigins.map((code) => originLabel(code)).join(" + ") || defaultLabel

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-base font-normal text-alternate">{title}</h2>
        {description ? (
          <p className="text-sm text-alternate/70">{description}</p>
        ) : null}
      </div>
      <div
        className={cn(
          "flex flex-row items-stretch gap-2 lg:grid lg:gap-4",
          !hideWarehouse && "lg:grid-cols-[minmax(220px,280px)_1fr]"
        )}
      >
        {!hideWarehouse && (
          <div className="w-full min-w-0 flex-1 lg:contents">
            <WarehouseDisplay
              warehouseLabel={warehouseLabel}
              batchLabel={batchLabel}
              locked={locked}
              value={warehouseValue}
              onChange={onWarehouseChange}
            />
          </div>
        )}
        <RatesPanel
          ratesEnabled={ratesEnabled}
          isLoading={isLoading}
          isError={isError}
          errorMessage={errorMessage}
          rates={rates}
          hasLtl={hasLtl}
          allLtl={allLtl}
        />
      </div>
    </section>
  )
}

export function segmentBatchLabel(
  items: { title: string }[],
  fallback: string
): string {
  if (items.length === 0) return fallback
  const uniqueTitles = [...new Set(items.map((item) => item.title.trim()))]
  if (uniqueTitles.length === 1) return uniqueTitles[0]
  return `${uniqueTitles[0]} +${uniqueTitles.length - 1} more`
}
