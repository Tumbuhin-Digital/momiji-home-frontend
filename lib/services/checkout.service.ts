import { apiClient } from "@/lib/api"
import { mapShipReadyInventoryDepletionFromApi } from "@/lib/domain/inventory.adapter"

import type {
  CheckoutConfirmResponseDto,
  CheckoutConfirmResult,
  CheckoutCreateInput,
  CheckoutCreateResult,
  CheckoutCreateResponseDto,
  CheckoutItem,
  CheckoutItemDto,
  CheckoutSummary,
  CheckoutSummaryDto,
  CheckoutSummaryInput,
} from "@/types/checkout"
import type {
  ShipReadyInventoryDepletion,
  ShipReadyInventoryDepletionApi,
} from "@/lib/domain/inventory.adapter"
import type { BaseResponse } from "@/types/core"

function mapCheckoutItemToDomain(dto: CheckoutItemDto): CheckoutItem {
  return {
    id: dto.id,
    variantId: dto.variant_id,
    title: dto.title,
    imageSrc: dto.image_src,
    quantity: dto.quantity,
    unitPrice: dto.unit_price,
    subtotal: dto.subtotal,
    depositAmount: dto.deposit_amount,
    balanceDue: dto.balance_due,
  }
}

function mapCheckoutSummaryToDomain(dto: CheckoutSummaryDto): CheckoutSummary {
  return {
    currency: dto.currency,
    dueNow: {
      shipReadyTotal: dto.due_now.ship_ready_total,
      preorderDeposit: dto.due_now.preorder_deposit,
      shipping: dto.due_now.shipping,
      shippingPreorderDeposit: dto.due_now.shipping_preorder_deposit,
      total: dto.due_now.total,
    },
    dueAugust: {
      preorderBalance: dto.due_august.preorder_balance,
      shippingPreorder: dto.due_august.shipping_preorder,
      total: dto.due_august.total,
    },
    shipReady: {
      items: dto.ship_ready.items.map(mapCheckoutItemToDomain),
      subtotal: dto.ship_ready.subtotal,
    },
    preOrder: {
      items: dto.pre_order.items.map(mapCheckoutItemToDomain),
      depositSubtotal: dto.pre_order.deposit_subtotal,
      balanceSubtotal: dto.pre_order.balance_subtotal,
    },
    shipping: {
      method: dto.shipping.method,
      cost: dto.shipping.cost,
      estimatedArrival: dto.shipping.estimated_arrival,
      shipReadyError: dto.shipping.ship_ready_error
        ? {
            code: dto.shipping.ship_ready_error.code,
            message: dto.shipping.ship_ready_error.message,
            details: dto.shipping.ship_ready_error.details,
          }
        : null,
      preOrderError: dto.shipping.preorder_error
        ? {
            code: dto.shipping.preorder_error.code,
            message: dto.shipping.preorder_error.message,
            details: dto.shipping.preorder_error.details,
          }
        : null,
    },
  }
}

async function getSummary(
  input: CheckoutSummaryInput
): Promise<CheckoutSummary> {
  const response = await apiClient.post<BaseResponse<CheckoutSummaryDto>>(
    "/checkout/summary",
    input
  )

  if (!response.data) {
    throw new Error("Failed to load checkout summary")
  }

  return mapCheckoutSummaryToDomain(response.data)
}

/** Matches the cart to current stock; returns what changed, or null. */
async function refreshCart(): Promise<ShipReadyInventoryDepletion | null> {
  const response = await apiClient.post<
    BaseResponse<{ change: ShipReadyInventoryDepletionApi | null }>
  >("/checkout/refresh-cart")
  return mapShipReadyInventoryDepletionFromApi(response.data?.change)
}

async function createCheckout(
  input: CheckoutCreateInput
): Promise<CheckoutCreateResult> {
  const response = await apiClient.post<
    BaseResponse<CheckoutCreateResponseDto>
  >("/checkout", input)

  if (!response.data || !response.data.checkout_url) {
    throw new Error("Failed to create checkout")
  }

  return {
    batchDepletion: response.data.batch_depletion || null,
    checkoutUrl: response.data.checkout_url,
    checkoutReference: response.data.checkout_reference || "",
    expiresAt: response.data.expires_at || null,
  }
}

async function releaseCheckout(input?: {
  checkoutReference?: string
}): Promise<void> {
  await apiClient.post<BaseResponse<null>>("/checkout/release", {
    checkout_reference: input?.checkoutReference,
  })
}

// GET /checkout/confirm?checkout_reference=<id>
async function getCheckoutConfirm(
  checkoutReference: string
): Promise<CheckoutConfirmResult> {
  const response = await apiClient.get<
    BaseResponse<CheckoutConfirmResponseDto>
  >("/checkout/confirm", { params: { checkout_reference: checkoutReference } })

  if (!response.data) {
    throw new Error("Failed to get checkout confirmation")
  }

  const d = response.data
  return {
    orderNumber: d.order_number,
    financialStatus: d.financial_status,
    customerEmail: d.customer_email,
    orderDate: d.order_date,
    totalBalanceDue: parseFloat(d.total_balance_due || "0"),
    totalChargedNow: parseFloat(d.total_charged_now || "0"),
    totalPrice: parseFloat(d.total_price || "0"),
    shipReadyShipping: parseFloat(d.ship_ready_shipping || "0"),
    preorderShippingEstimate: parseFloat(d.preorder_shipping_estimate || "0"),
    preorderShippingPrepaid: parseFloat(d.preorder_shipping_prepaid || "0"),
    preorderShippingRemaining: parseFloat(d.preorder_shipping_remaining || "0"),
    hasLtl: Boolean(d.has_ltl),
    allLtl: Boolean(d.all_ltl),
    items: (d.items || []).map((item) => ({
      title: item.title,
      amountCharged: parseFloat(item.amount_charged || "0"),
      balanceDue: parseFloat(item.balance_due || "0"),
      itemStatus: item.item_status,
      quantity: item.quantity,
      type: item.type,
    })),
  }
}

export const checkoutService = {
  refreshCart,
  createCheckout,
  getCheckoutConfirm,
  getSummary,
  releaseCheckout,
}
