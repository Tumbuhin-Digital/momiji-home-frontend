"use client"

import { useMemo, useState } from "react"

import { AlertCircle, Package, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"

import {
  useCalculatePreorderShipping,
  useUpdatePreorderShipping,
} from "@/hooks/use-orders"
import { shippingErrorDescription } from "@/lib/shipping-error"
import { formatCurrency } from "@/lib/utils"
import { WAREHOUSE_ITEMS, warehouseLabel, type WarehouseCode } from "@/lib/warehouse"

import type { PreorderCalculateShippingModalProps } from "@/types/orders"
import type {
  OrderLineItem,
  PreorderPackingItem,
} from "@/types/orders/entities"

const KG_TO_LB = 2.20462
const SHIPPING_BUFFER_PERCENT = 10

function defaultPacking(items: OrderLineItem[]): PreorderPackingItem[] {
  return items.map((item) => ({
    lineItemId: item.productId,
    quantity: item.quantity,
    boxCount: item.quantity,
    isNested: false,
  }))
}

function mergePacking(
  items: OrderLineItem[],
  saved?: PreorderPackingItem[]
): PreorderPackingItem[] {
  if (!saved?.length) return defaultPacking(items)
  const savedMap = new Map(saved.map((p) => [p.lineItemId, p]))
  return items.map((item) => {
    const existing = savedMap.get(item.productId)
    if (existing) {
      const quantity = item.quantity
      let boxCount = existing.boxCount
      if (!existing.isNested) {
        if (boxCount <= 0 || boxCount > quantity) {
          boxCount = quantity
        } else if (quantity % boxCount !== 0) {
          boxCount = quantity
        }
      }
      return {
        ...existing,
        quantity,
        boxCount: existing.isNested ? 0 : boxCount,
      }
    }
    return {
      lineItemId: item.productId,
      quantity: item.quantity,
      boxCount: item.quantity,
      isNested: false,
    }
  })
}

function formatDims(item: OrderLineItem): string {
  const cmToIn = 0.393701
  const l = (item.depthCm ?? 0) * cmToIn
  const w = (item.widthCm ?? 0) * cmToIn
  const h = (item.heightCm ?? 0) * cmToIn
  if (!l && !w && !h) return "—"
  return `${l.toFixed(0)}×${w.toFixed(0)}×${h.toFixed(0)} in`
}

function itemWeightLb(item: OrderLineItem): number {
  const kg = item.weightKg ?? 0
  return kg > 0 ? kg * KG_TO_LB : 1
}

function formatAddress(order: PreorderCalculateShippingModalProps["order"]) {
  const addr = order.shippingAddress
  if (!addr) return "-"
  return `${addr.address1}${addr.address2 ? `, ${addr.address2}` : ""}, ${addr.city}, ${addr.province} ${addr.zip}`
}

function formatRateCalculatedAt(iso?: string): string | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

function initialFinalPrice(
  shipment: PreorderCalculateShippingModalProps["shipment"]
): string {
  if (shipment?.finalShippingPrice != null) {
    return shipment.finalShippingPrice.toFixed(2)
  }
  if (shipment?.estimatedShipping != null) {
    return shipment.estimatedShipping.toFixed(2)
  }
  return ""
}

export function PreorderCalculateShippingModal({
  order,
  items,
  isOpen,
  onClose,
  mode = "initial",
  onSaved,
  onShippingConfigured,
  batchId = null,
  shipment: shipmentProp,
}: PreorderCalculateShippingModalProps) {
  const calculateShipping = useCalculatePreorderShipping(order.id)
  const updateShipping = useUpdatePreorderShipping(order.id)

  // order.preorderShipment is the unbatched/checkout row. A batch group has no row until its
  // first calculation, and falling back would seed this group's final price, packing and
  // prepaid credit from a different group's shipment — one click from saving another group's
  // shipping price onto this one. Order-level facts are read explicitly below instead.
  const shipment = shipmentProp ?? (batchId ? undefined : order.preorderShipment)

  const [packing, setPacking] = useState<PreorderPackingItem[]>(() =>
    mergePacking(items, shipment?.packing)
  )

  // Origin is an order-level fact, not a per-group amount: the backend inherits it from the
  // checkout row when rating a batch group that has no shipment yet, so mirror that instead
  // of falling back to the "east" default and labelling the wrong warehouse.
  const savedOrigin: WarehouseCode =
    shipment?.warehouseOrigin ??
    order.preorderShipment?.warehouseOrigin ??
    "east"
  const [warehouseOrigin, setWarehouseOrigin] =
    useState<WarehouseCode>(savedOrigin)
  const originChanged = warehouseOrigin !== savedOrigin
  // The balance request already billed this group's shipping from the saved warehouse.
  const originLocked = Boolean(
    shipment?.invoiceSentAt || shipment?.invoiceUrl || shipment?.invoicePaidAt
  )
  const checkoutEstimate = shipment?.estimatedShipping
  const [finalPrice, setFinalPrice] = useState<string>(() =>
    initialFinalPrice(shipment)
  )
  const [notes, setNotes] = useState(() => shipment?.shippingNotes ?? "")
  const [currentEstimate, setCurrentEstimate] = useState<number | undefined>()
  const [currentBaseCost, setCurrentBaseCost] = useState<number | undefined>()
  const [currentBufferAmount, setCurrentBufferAmount] = useState<
    number | undefined
  >()
  const [rateCalculatedAt, setRateCalculatedAt] = useState<string | undefined>(
    () => shipment?.rateCalculatedAt
  )
  const [saveError, setSaveError] = useState<string | undefined>()

  const totalBoxes = useMemo(
    () => packing.reduce((sum, p) => sum + (p.isNested ? 0 : p.boxCount), 0),
    [packing]
  )

  const totalWeightLb = useMemo(() => {
    return packing.reduce((sum, p) => {
      if (p.isNested || p.boxCount <= 0) return sum
      const item = items.find((i) => i.productId === p.lineItemId)
      if (!item) return sum
      return sum + itemWeightLb(item) * p.boxCount
    }, 0)
  }, [packing, items])

  const hasCheckoutEstimate = checkoutEstimate != null
  const hasCurrentEstimate = currentEstimate != null
  const parsedFinalPrice = parseFloat(finalPrice)
  const hasValidFinalPrice =
    finalPrice !== "" && !Number.isNaN(parsedFinalPrice) && parsedFinalPrice >= 0
  // Carrier calc is optional — LTL / freight often has no ShipStation rate.
  const canSave = hasValidFinalPrice && totalBoxes > 0
  // Batch groups often only have a prior admin calc, not the original checkout quote.
  const priorEstimateLabel = batchId
    ? "Prior estimate"
    : "Checkout estimate — full (UPS Ground)"

  // The customer already paid 50% of the checkout estimate. The settlement invoice
  // bills the full final price minus that, so the admin still enters the FULL price.
  // Legacy orders (pre-split scheme) have no prepaid amount and bill the full price.
  // The deduction follows the price being typed: up to the group's limit, never more
  // than the price itself — the same rule the backend applies when it saves.
  const prepaidLimit =
    shipment?.prepaidShippingLimit ?? shipment?.prepaidShipping ?? 0
  const hasPrepaidShipping = prepaidLimit > 0
  const prepaidShipping = hasValidFinalPrice
    ? Math.min(prepaidLimit, Math.round(parsedFinalPrice * 100) / 100)
    : prepaidLimit
  const remainingToBill = hasValidFinalPrice
    ? Math.max(0, Math.round((parsedFinalPrice - prepaidShipping) * 100) / 100)
    : undefined
  const rateCalculatedLabel = formatRateCalculatedAt(rateCalculatedAt)

  // Request Second Payment already created this group's invoice. Saving re-prices that
  // same invoice, so the link the customer may hold keeps working with the new total.
  const updatesPaymentLink =
    Boolean(shipment?.invoiceUrl || shipment?.invoiceSentAt) &&
    !shipment?.invoicePaidAt

  const toggleNested = (lineItemId: string, checked: boolean) => {
    setPacking((prev) =>
      prev.map((p) => {
        if (p.lineItemId !== lineItemId) return p
        const item = items.find((i) => i.productId === lineItemId)
        return {
          ...p,
          isNested: !checked,
          boxCount: checked ? (item?.quantity ?? 1) : 0,
        }
      })
    )
  }

  const handleOriginChange = (next: string | null) => {
    if ((next !== "east" && next !== "west") || next === warehouseOrigin) return
    setWarehouseOrigin(next)
    // The price belongs to the previous warehouse, so it has to be set again.
    setFinalPrice(next === savedOrigin ? initialFinalPrice(shipment) : "")
    setCurrentEstimate(undefined)
    setCurrentBaseCost(undefined)
    setCurrentBufferAmount(undefined)
    setRateCalculatedAt(
      next === savedOrigin ? shipment?.rateCalculatedAt : undefined
    )
    setSaveError(undefined)
  }

  const handleCalculate = async () => {
    setSaveError(undefined)
    try {
      const res = await calculateShipping.mutateAsync({
        batch_id: batchId ?? null,
        warehouse_origin: originChanged ? warehouseOrigin : undefined,
        packing: packing.map((p) => {
          const itemQty =
            items.find((i) => i.productId === p.lineItemId)?.quantity ?? 0
          const quantity = Math.min(p.quantity ?? itemQty, itemQty) || itemQty
          let boxCount = p.boxCount
          if (!p.isNested && boxCount > quantity) {
            boxCount = quantity
          }
          return {
            line_item_id: p.lineItemId,
            quantity,
            box_count: boxCount,
            is_nested: p.isNested,
          }
        }),
      })
      const est = parseFloat(res.estimated_shipping)
      setCurrentEstimate(est)
      const base = res.base_cost != null ? parseFloat(res.base_cost) : est
      const buffer =
        res.buffer_amount != null ? parseFloat(res.buffer_amount) : undefined
      setCurrentBaseCost(Number.isNaN(base) ? undefined : base)
      setCurrentBufferAmount(
        buffer != null && !Number.isNaN(buffer) ? buffer : undefined
      )
      if (res.rate_calculated_at) {
        setRateCalculatedAt(res.rate_calculated_at)
      }
      setPacking(
        res.packing.map((p) => ({
          lineItemId: p.line_item_id,
          quantity: p.quantity,
          boxCount: p.box_count,
          isNested: p.is_nested,
        }))
      )
      // Pre-fill final price from buffered rate (carrier + 10%); admin can edit before save.
      if (originChanged || !shipment?.finalShippingPrice) {
        setFinalPrice(res.estimated_shipping)
      }
    } catch (error: unknown) {
      setSaveError(shippingErrorDescription(error))
    }
  }

  const handleSaveAndClose = async () => {
    setSaveError(undefined)
    if (totalBoxes <= 0) {
      setSaveError("At least one shippable box is required.")
      return
    }
    const price = parseFloat(finalPrice)
    if (Number.isNaN(price) || price < 0) {
      setSaveError("Enter a valid final shipping price.")
      return
    }
    try {
      await updateShipping.mutateAsync({
        batch_id: batchId ?? null,
        warehouse_origin: originChanged ? warehouseOrigin : undefined,
        final_shipping_price: price,
        shipping_notes: notes,
        packing: packing.map((p) => {
          const itemQty =
            items.find((i) => i.productId === p.lineItemId)?.quantity ?? 0
          const quantity = Math.min(p.quantity ?? itemQty, itemQty) || itemQty
          let boxCount = p.boxCount
          if (!p.isNested && boxCount > quantity) {
            boxCount = quantity
          }
          return {
            line_item_id: p.lineItemId,
            quantity,
            box_count: boxCount,
            is_nested: p.isNested,
          }
        }),
      })
      onSaved?.()
      onShippingConfigured?.()
      onClose()
    } catch (error: unknown) {
      setSaveError(shippingErrorDescription(error))
    }
  }

  const isBusy = calculateShipping.isPending || updateShipping.isPending
  const totalItems = items.reduce((sum, i) => sum + i.quantity, 0)

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(open) => !open && !isBusy && onClose()}
    >
      <DialogContent
        className="flex max-h-[92vh] w-[95vw] max-w-2xl flex-col gap-0 overflow-hidden p-0"
        showCloseButton={false}
      >
        <DialogHeader className="shrink-0 border-b border-[#EBEBEB] px-6 py-4">
          <div className="flex items-start justify-between gap-4">
            <div className="text-left">
              <DialogTitle className="text-2xl font-bold text-[#2C3E50]">
                #{order.orderNumber}
              </DialogTitle>
              <p className="text-sm text-[#7F8C8D]">
                {totalItems} items · pre-order
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="shrink-0 rounded bg-[#F1F2F6] hover:bg-[#E1E2E6]"
              onClick={onClose}
              disabled={isBusy}
            >
              <XIcon className="size-5 text-[#7F8C8D]" />
              <span className="sr-only">Close</span>
            </Button>
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-4">
          <div className="rounded-xl border border-[#EBEBEB] bg-[#F4F1ED] p-4">
            <p className="mb-3 text-sm font-semibold text-[#4A4A4A]">
              Customer Information
            </p>
            <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs text-[#959595]">Name</p>
                <p className="text-[#4A4A4A]">{order.customer?.name || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-[#959595]">Email</p>
                <p className="text-[#4A4A4A]">{order.customer?.email || "-"}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-[#959595]">Address</p>
                <p className="text-[#4A4A4A]">{formatAddress(order)}</p>
              </div>
            </div>
          </div>

          {/* LCL placeholder — out of scope */}
          <div
            data-placeholder="lcl-detection"
            className="hidden"
            aria-hidden
          />

          <div className="rounded-xl border border-[#D9E2E8] bg-white p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                Box Packing
              </h4>
              <span className="text-xs text-slate-500">
                Untick items nested inside another box
              </span>
            </div>
            {order.shipTogether &&
              items.some(
                (item) =>
                  item.type === "ship-ready" || item.type === "ship_ready"
              ) && (
                <p className="mb-3 text-xs text-amber-700">
                  Ship together: ship-ready items are included in this combined
                  shipment weight and rate.
                </p>
              )}

            <div className="space-y-2">
              {items.map((item) => {
                const pack = packing.find(
                  (p) => p.lineItemId === item.productId
                )
                const isNested = pack?.isNested ?? false
                const boxCount = pack?.boxCount ?? item.quantity
                const isShipReady =
                  item.type === "ship-ready" || item.type === "ship_ready"

                return (
                  <label
                    key={item.productId}
                    className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 ${
                      isNested
                        ? "border-orange-200 bg-orange-50/50 opacity-75"
                        : "border-slate-200 bg-slate-50/50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      className="mt-1 size-4 shrink-0 accent-primary"
                      checked={!isNested}
                      onChange={(e) =>
                        toggleNested(item.productId, e.target.checked)
                      }
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p
                          className={`font-medium text-slate-800 ${isNested ? "line-through" : ""}`}
                        >
                          {item.title}
                        </p>
                        {isShipReady && (
                          <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                            SHIP READY
                          </span>
                        )}
                        {isNested && (
                          <span className="rounded bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-700">
                            NESTED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {item.sku || item.shopifyProductId} · {formatDims(item)}{" "}
                        · {itemWeightLb(item).toFixed(2)} lb · qty{" "}
                        {item.quantity}
                      </p>
                    </div>
                    <div className="shrink-0 text-right text-sm">
                      <p className="font-semibold text-slate-700">
                        {isNested
                          ? "0 box"
                          : `${boxCount} box${boxCount !== 1 ? "es" : ""}`}
                      </p>
                    </div>
                  </label>
                )
              })}
            </div>

            <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
              <span>
                <Package className="mr-1 inline size-4" />
                {totalBoxes} boxes total
              </span>
              <span>{totalWeightLb.toFixed(2)} lb total weight</span>
            </div>
          </div>

          <div className="rounded-xl border border-[#D9E2E8] bg-white p-4">
            <h4 className="mb-3 text-xs font-bold tracking-wide text-slate-500 uppercase">
              Shipping
            </h4>

            <p className="mb-3 text-xs text-slate-500">
              Optionally recalculate a ShipStation ground rate for your packing
              plan (carrier + {SHIPPING_BUFFER_PERCENT}% buffer). For LTL /
              freight that cannot be rated automatically, skip Calculate and
              enter the Unishippers final shipping price below.
            </p>

            <div className="mb-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
              <div className="flex items-center justify-between gap-4">
                <Label
                  htmlFor="modal-warehouse-origin"
                  className="font-normal text-slate-600"
                >
                  Warehouse origin
                </Label>
                {originLocked ? (
                  <span className="font-medium text-slate-900">
                    {warehouseLabel(warehouseOrigin)}
                  </span>
                ) : (
                  <Select
                    value={warehouseOrigin}
                    onValueChange={handleOriginChange}
                    disabled={isBusy}
                    items={WAREHOUSE_ITEMS}
                  >
                    <SelectTrigger
                      id="modal-warehouse-origin"
                      className="w-48 bg-white"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {WAREHOUSE_ITEMS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
              {originLocked && (
                <p className="text-xs text-slate-500">
                  The second payment was already requested, so the warehouse can
                  no longer be changed.
                </p>
              )}
              {originChanged && (
                <p className="text-xs text-amber-700">
                  Calculate shipping again from this warehouse, or enter the new
                  price. The change is saved together with the price.
                </p>
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mb-4 border-[#A2D2FF] bg-[#D3E5FF] text-[#0052CC] hover:bg-[#BDE0FE]"
              onClick={handleCalculate}
              disabled={isBusy || totalBoxes === 0}
            >
              {calculateShipping.isPending ? (
                <>
                  <Spinner className="mr-2" />
                  Calculating...
                </>
              ) : (
                "Calculate Shipping"
              )}
            </Button>

            {(hasCheckoutEstimate ||
              hasCurrentEstimate ||
              hasPrepaidShipping ||
              hasValidFinalPrice) && (
              <div className="mb-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-sm">
                {hasCheckoutEstimate ? (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-600">{priorEstimateLabel}</span>
                    <span className="font-medium">
                      {formatCurrency(checkoutEstimate!)} USD
                    </span>
                  </div>
                ) : (
                  <p className="text-xs text-slate-500">
                    No checkout carrier estimate (common for LTL). Enter the
                    final freight price from Unishippers.
                  </p>
                )}
                {hasCurrentEstimate && (
                  <div
                    className={
                      hasCheckoutEstimate
                        ? "border-t border-slate-200 pt-3"
                        : undefined
                    }
                  >
                    <div className="flex justify-between gap-4">
                      <span className="text-slate-600">
                        Current estimate ({totalBoxes}{" "}
                        {totalBoxes === 1 ? "box" : "boxes"})
                      </span>
                      <span className="font-medium">
                        {formatCurrency(currentEstimate!)} USD
                      </span>
                    </div>
                    {(currentBaseCost != null ||
                      currentBufferAmount != null) && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatCurrency(currentBaseCost ?? currentEstimate!)}{" "}
                        carrier
                        {currentBufferAmount != null &&
                          !Number.isNaN(currentBufferAmount) && (
                            <>
                              {" "}
                              + {formatCurrency(currentBufferAmount)} buffer (
                              {SHIPPING_BUFFER_PERCENT}%)
                            </>
                          )}
                      </p>
                    )}
                    {rateCalculatedLabel && (
                      <p className="mt-0.5 text-xs text-slate-500">
                        Last calculated: {rateCalculatedLabel}
                      </p>
                    )}
                  </div>
                )}
                {!hasCurrentEstimate && rateCalculatedLabel && (
                  <p className="text-xs text-slate-500">
                    Last calculated: {rateCalculatedLabel}
                  </p>
                )}
                {hasValidFinalPrice && (
                  <div
                    className={
                      hasCheckoutEstimate || hasCurrentEstimate
                        ? "flex justify-between gap-4 border-t border-slate-200 pt-3"
                        : "flex justify-between gap-4"
                    }
                  >
                    <span className="text-slate-600">
                      Final shipping (admin)
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(parsedFinalPrice)} USD
                    </span>
                  </div>
                )}
                {hasPrepaidShipping && (
                  <div className="flex justify-between gap-4">
                    <span className="text-slate-600">
                      Already paid at checkout (50%)
                    </span>
                    <span className="font-medium text-emerald-700">
                      −{formatCurrency(prepaidShipping)} USD
                    </span>
                  </div>
                )}
                {hasPrepaidShipping && remainingToBill != null && (
                  <div className="flex justify-between gap-4 border-t border-slate-200 pt-3">
                    <span className="font-medium text-slate-700">
                      Billed on settlement invoice
                    </span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(remainingToBill)} USD
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label
                  htmlFor="modal-final-shipping-price"
                  className="text-sm font-medium"
                >
                  Final shipping price
                </Label>
                <Input
                  id="modal-final-shipping-price"
                  type="text"
                  inputMode="decimal"
                  value={finalPrice}
                  onChange={(e) => {
                    const val = e.target.value
                    if (val === "" || /^\d*\.?\d*$/.test(val)) {
                      setFinalPrice(val)
                    }
                  }}
                  placeholder="0.00"
                  className="**:data-[slot=input]:h-11 **:data-[slot=input]:px-3 **:data-[slot=input]:text-lg **:data-[slot=input]:leading-11 **:data-[slot=input]:font-medium"
                />
                {hasPrepaidShipping && (
                  <p className="text-xs text-slate-500">
                    Enter the <strong>full</strong> shipping price. The{" "}
                    {formatCurrency(prepaidLimit)} already collected at checkout
                    is deducted automatically on the settlement invoice.
                  </p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="modal-shipping-notes">
                  Shipping notes (customer-facing)
                </Label>
                <Textarea
                  id="modal-shipping-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional notes for invoice and customer email"
                />
              </div>
            </div>

            {updatesPaymentLink && (
              <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-[#FF850D] bg-[#FF850D1A] p-3 text-xs leading-normal text-[#FF850D]">
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#FF850D]" />
                <span>
                  The payment link for this group already exists. Saving updates
                  that same invoice: the link stays the same and shows the new
                  total. The customer is not emailed — if they already received
                  the invoice, open <strong>Payment Link</strong> and choose{" "}
                  <strong>Resend invoice</strong> so they get the new breakdown.
                </span>
              </div>
            )}

            {saveError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm whitespace-pre-line text-red-700">
                {saveError}
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="shrink-0 gap-2 border-t border-[#EBEBEB] px-6 py-4 sm:justify-end">
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <Button
            type="button"
            onClick={handleSaveAndClose}
            disabled={isBusy || !canSave}
          >
            {updateShipping.isPending ? (
              <>
                <Spinner className="mr-2" />
                Saving...
              </>
            ) : updatesPaymentLink ? (
              "Save & update invoice"
            ) : mode === "edit" ? (
              "Save changes"
            ) : (
              "Save shipping & close"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
