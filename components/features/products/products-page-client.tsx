/* eslint-disable @typescript-eslint/no-unused-vars */
"use client"

import Image from "next/image"
import { Fragment, Suspense, useMemo, useState } from "react"

import {
  Boxes,
  ChevronDown,
  ChevronRight,
  Edit2,
  Link2,
  ListFilter,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  Upload,
} from "lucide-react"
import {
  parseAsInteger,
  parseAsNumberLiteral,
  parseAsString,
  useQueryState,
} from "nuqs"

import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import dynamic from "next/dynamic"

import { DimensionsCsvModal } from "@/components/features/products/dimensions-csv-modal"
import { EditPriceModal } from "@/components/features/products/edit-price-modal"
import { LinkSkuModal } from "@/components/features/products/link-sku-modal"
import { AddCustomProductModal } from "@/components/features/products/add-custom-product-modal"
import { BatchStatusCancelModal } from "@/components/features/products/batch-status-cancel-modal"
import { ManageBatchModal } from "@/components/features/products/manage-batch-modal"
import { ProductTableSkeleton } from "@/components/features/products/product-table-skeleton"
import { StockWarningModal } from "@/components/features/products/stock-warning-modal"

const DynamicImageCarousel = dynamic(
  () => import("@/components/global/image-carousel"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-full w-full rounded-md" />,
  }
)

import { toastManager } from "@/components/ui/toast"

import {
  useForceSync,
  useProductSyncOnVisit,
  useProducts,
  useUpdateProductStatus,
  useUpdateVariantLtl,
  useUpdateVariantStatus,
} from "@/hooks"
import { useStockLevels } from "@/hooks/use-products"
import { formatVariantSpecs } from "@/lib/units"
import { formatCurrency, formatLastSynced } from "@/lib/utils"

import { AutomaticStatusItems, StockCell } from "./stock-status"

import type {
  Product,
  ProductCategory,
  ProductImage,
  ProductStatusInput,
} from "@/types/products"

function statusDotClass(category: ProductCategory | "mixed") {
  if (category === "ship-ready") return "bg-[#29CE2D]"
  if (category === "pre-order") return "bg-[#FF8D28]"
  return "bg-[#FF383C]"
}

function statusLabel(category: ProductCategory | "mixed") {
  if (category === "pre-order") return "Pre-Order"
  if (category === "inactive") return "Inactive"
  if (category === "mixed") return "Mixed"
  return category.replace("-", " ")
}

function isUnlistedStatus(status?: string) {
  return (status || "").toLowerCase() === "unlisted"
}

/** Parent title when variants are "Product Title - Option" (product titles may already contain " - "). */
function inferParentProductTitle(titles: string[]): string {
  if (titles.length === 0) return ""
  const sorted = [...titles].sort((a, b) => a.length - b.length)
  for (const candidate of sorted) {
    if (
      titles.every((t) => t === candidate || t.startsWith(`${candidate} - `))
    ) {
      return candidate
    }
  }
  const withDash = titles.find((t) => t.includes(" - "))
  if (withDash) {
    return withDash.split(" - ").slice(0, -1).join(" - ")
  }
  return titles[0]!
}

/** Option label for a variant row under a multi-variant product group. */
function variantOptionLabel(variantTitle: string, parentTitle: string): string {
  const prefix = `${parentTitle} - `
  if (variantTitle.startsWith(prefix)) {
    return variantTitle.slice(prefix.length)
  }
  if (variantTitle === parentTitle) {
    return "Default Title"
  }
  const parts = variantTitle.split(" - ")
  return parts.length > 1 ? parts[parts.length - 1]! : variantTitle
}

function LtlStatusToggle({
  checked,
  disabled,
  onCheckedChange,
}: {
  checked: boolean
  disabled?: boolean
  onCheckedChange: (checked: boolean) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
        className="data-checked:border-[#29CE2D]/40 data-checked:bg-[#29CE2D] data-unchecked:border-black/90 data-unchecked:bg-black/40"
      />
      <span
        className={
          checked
            ? "text-sm font-medium text-[#29CE2D]"
            : "text-sm text-slate-400"
        }
      >
        {checked ? "On" : "Off"}
      </span>
    </div>
  )
}

function effectivePrice(product: Product) {
  const usdMarket = product.pricing.markets["USD"]
  return usdMarket?.price ?? product.pricing.basePrice
}

const searchParser = parseAsString.withDefault("")
const filterParser = parseAsString.withDefault("all")
const sortParser = parseAsString.withDefault("name_asc")
const pageParser = parseAsInteger.withDefault(1)
const PAGE_SIZES = [15, 25, 50] as const
const pageSizeParser = parseAsNumberLiteral(PAGE_SIZES).withDefault(
  PAGE_SIZES[0]
)

function hasOpenBatches(product: Product) {
  return (
    product.batchSummary &&
    (product.batchSummary.activeCount > 0 ||
      product.batchSummary.queuedCount > 0)
  )
}

function buildPaginationWindow(currentPage: number, totalPages: number) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1)
  }

  const pages = new Set<number>([
    1,
    totalPages,
    currentPage - 1,
    currentPage,
    currentPage + 1,
  ])
  const sortedPages = Array.from(pages)
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b)

  const result: Array<number | "ellipsis"> = []
  for (let i = 0; i < sortedPages.length; i++) {
    const page = sortedPages[i]
    const previous = sortedPages[i - 1]

    if (i > 0 && previous !== undefined && page - previous > 1) {
      result.push("ellipsis")
    }

    result.push(page)
  }

  return result
}

export default function ProductsPageClient() {
  const [search, setSearch] = useQueryState("search", searchParser)
  const [filter, setFilter] = useQueryState("filter", filterParser)
  const [sort, setSort] = useQueryState("sort", sortParser)
  const [page, setPage] = useQueryState("page", pageParser)
  const [pageSize, setPageSize] = useQueryState("per_page", pageSizeParser)

  const [editModalOpen, setEditModalOpen] = useState(false)
  const [linkSkuModalOpen, setLinkSkuModalOpen] = useState(false)
  const [csvModalOpen, setCsvModalOpen] = useState(false)
  const [customProductModalOpen, setCustomProductModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [linkSkuProduct, setLinkSkuProduct] = useState<Product | null>(null)

  const [expandedProducts, setExpandedProducts] = useState<
    Record<string, boolean>
  >({})
  const [confirmShipReadyOpen, setConfirmShipReadyOpen] = useState(false)
  const [pendingShipReadyTarget, setPendingShipReadyTarget] = useState<
    string | null
  >(null)
  const [manageBatchOpen, setManageBatchOpen] = useState(false)
  const [batchVariant, setBatchVariant] = useState<Product | null>(null)
  const [pendingStatusChange, setPendingStatusChange] = useState<{
    confirmBatchCancel: true
    fulfillment_type: ProductStatusInput
    mode: "product" | "variant"
    productId?: string
    variantId?: string
    productName: string
  } | null>(null)

  const updateProductStatusMutation = useUpdateProductStatus()
  const updateVariantStatusMutation = useUpdateVariantStatus()
  const updateVariantLtlMutation = useUpdateVariantLtl()
  const forceSyncMutation = useForceSync()
  useProductSyncOnVisit()

  const { data: stockLevels } = useStockLevels()
  /** The status follows stock, so admins only choose automatic or inactive. */
  const isAutomatic = (variant: Product) =>
    Boolean(stockLevels?.active) && variant.inventory.tracked !== false
  const hasBatchControl = (variant: Product) =>
    variant.category === "pre-order" ||
    (isAutomatic(variant) && variant.category === "ship-ready")

  const handleSync = async () => {
    try {
      await forceSyncMutation.mutateAsync()
      toastManager.add({
        title: "Sync complete",
        description: "Products were refreshed from Shopify.",
        type: "success",
      })
    } catch {
      toastManager.add({
        title: "Sync failed",
        description:
          "Could not sync products from Shopify. This can take up to a couple of minutes — try again.",
        type: "error",
      })
    }
  }

  const handleVariantLtlChange = async (variant: Product, isLtl: boolean) => {
    await updateVariantLtlMutation.mutateAsync({
      variant_id: variant.sku,
      is_ltl: isLtl,
    })
  }

  const productsQuery = useProducts({
    search,
    fulfillment_type:
      filter === "ship-ready"
        ? "ship_ready"
        : filter === "pre-order"
          ? "pre_order"
          : filter === "inactive"
            ? "inactive"
            : filter === "mixed"
              ? "mixed"
              : filter === "unlisted"
                ? "unlisted"
                : undefined,
    sort: sort || "name_asc",
    page,
    limit: pageSize,
  })

  const totalProducts = productsQuery.data?.total ?? 0
  const totalPages = productsQuery.data?.totalPages ?? 1
  const paginationItems = useMemo(
    () => buildPaginationWindow(page, totalPages),
    [page, totalPages]
  )

  const isFilterActive =
    search !== "" || filter !== "all" || sort !== "name_asc"

  const rows = useMemo(() => {
    const list = productsQuery.data?.data ?? []
    const groups: Record<
      string,
      {
        shopifyProductId: string
        title: string
        imageUrl: string
        images: ProductImage[]
        variants: Product[]
        isCustom: boolean
      }
    > = {}

    list.forEach((item) => {
      const key = item.shopifyProductId || item.id.split("-")[0]
      if (!groups[key]) {
        groups[key] = {
          shopifyProductId: key,
          title: item.title,
          imageUrl: item.imageUrl,
          images: item.images || [],
          variants: [],
          isCustom: item.origin === "custom",
        }
      }
      groups[key].variants.push(item)
      if (item.origin === "custom") {
        groups[key].isCustom = true
      }
    })

    // Multi-variant Shopify products are shown as "Parent - Option"; strip the
    // option for the parent row. Single-SKU products often bake size into the
    // product title itself (e.g. "... Mint Green - Extra Large") — keep it.
    // Parent titles may already contain " - " (e.g. "... Mint Green - Small"),
    // so do not take split(" - ")[0] — that would drop the size segment.
    return Object.values(groups).map((group) => {
      if (group.variants.length <= 1) {
        return { ...group, title: group.variants[0]?.title ?? group.title }
      }
      const parentTitle = inferParentProductTitle(
        group.variants.map((v) => v.title)
      )
      return { ...group, title: parentTitle || group.title }
    })
  }, [productsQuery.data])

  const toggleExpand = (productId: string) => {
    setExpandedProducts((prev) => ({
      ...prev,
      [productId]: !prev[productId],
    }))
  }

  const handleSearchChange = (val: string) => {
    setSearch(val || null, { throttleMs: 300 })
    setPage(1)
  }

  const openEditModal = (product: Product) => {
    setSelectedProduct(product)
    setEditModalOpen(true)
  }

  const openLinkSkuModal = (product: Product) => {
    setLinkSkuProduct(product)
    setLinkSkuModalOpen(true)
  }

  const openBatchModal = (variant: Product) => {
    setBatchVariant(variant)
    setManageBatchOpen(true)
  }

  const handleProductStatusChange = async (
    productId: string,
    productName: string,
    fulfillmentType: ProductStatusInput,
    confirmBatchCancel = false
  ) => {
    try {
      await updateProductStatusMutation.mutateAsync({
        productId,
        input: {
          confirm_batch_cancel: confirmBatchCancel,
          fulfillment_type: fulfillmentType,
        },
      })
      setPendingStatusChange(null)
    } catch (error) {
      const code =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (error as any)?.response?.data?.error?.code
      if (code === "batch_cancel_confirmation_required") {
        setPendingStatusChange({
          confirmBatchCancel: true,
          fulfillment_type: fulfillmentType,
          mode: "product",
          productId,
          productName,
        })
        return
      }
      throw error
    }
  }

  const handleVariantStatusChange = async (
    variant: Product,
    fulfillmentType: ProductStatusInput,
    confirmBatchCancel = false
  ) => {
    try {
      await updateVariantStatusMutation.mutateAsync({
        confirm_batch_cancel: confirmBatchCancel,
        fulfillment_type: fulfillmentType,
        variant_id: variant.sku,
      })
      setPendingStatusChange(null)
    } catch (error) {
      const code =
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (error as any)?.response?.data?.error?.code
      if (code === "batch_cancel_confirmation_required") {
        setPendingStatusChange({
          confirmBatchCancel: true,
          fulfillment_type: fulfillmentType,
          mode: "variant",
          productName: variant.title,
          variantId: variant.sku,
        })
        return
      }
      throw error
    }
  }

  return (
    <Suspense
      fallback={
        <div className="flex h-screen flex-col items-center justify-center gap-4">
          <Loader2 className="size-8 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">
            Synchronizing Master Catalog...
          </p>
        </div>
      }
    >
      <div className="flex flex-col gap-6 p-6">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-[32px] font-medium text-neutral-800">
              Product Details
            </h1>
            <p className="text-lg text-neutral-400">
              {formatLastSynced(new Date())} · {productsQuery.data?.total || 0}{" "}
              products in total
            </p>
          </div>
          <div className="flex w-full flex-col gap-2 sm:w-fit sm:flex-row">
            <Button
              type="button"
              size="xl"
              variant="outline"
              onClick={() => void handleSync()}
              disabled={forceSyncMutation.isPending}
              className="h-13! w-full sm:w-fit"
            >
              <RotateCcw
                className={`size-4 ${forceSyncMutation.isPending ? "animate-spin" : ""}`}
              />
              {forceSyncMutation.isPending ? "Syncing…" : "Sync"}
            </Button>
            <Button
              type="button"
              size="xl"
              variant="outline"
              onClick={() => setCustomProductModalOpen(true)}
              className="h-13! w-full sm:w-fit"
            >
              <Plus className="size-4" />
              Add Custom / Edit Product
            </Button>
            <Button
              type="button"
              size="xl"
              onClick={() => setCsvModalOpen(true)}
              className="h-13! w-full sm:w-fit"
            >
              <Upload className="size-4" />
              Upload Packaging
            </Button>
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="flex items-center gap-2">
            <InputGroup className="h-11 flex-1 rounded-md border-primary shadow-sm has-[input:focus-visible]:border-primary/20 has-[input:focus-visible]:ring-primary/20">
              <InputGroupAddon>
                <div className="flex size-6 items-center justify-center gap-2 rounded-full bg-primary/20">
                  <Search
                    className="size-3 text-primary"
                    aria-hidden="true"
                    strokeWidth={1.5}
                  />
                </div>
              </InputGroupAddon>
              <InputGroupInput
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search Product"
                className="text-sm"
              />
            </InputGroup>
            <div className="flex gap-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    className="h-11! gap-2 rounded-sm border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-600"
                  >
                    <ListFilter className="size-5" strokeWidth={1.5} /> Filter
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-48 rounded-xl bg-white shadow-lg"
                >
                  <DropdownMenuCheckboxItem
                    checked={sort === "name_asc"}
                    onCheckedChange={() => {
                      setSort(sort === "name_asc" ? "created_at" : "name_asc")
                      setPage(1)
                    }}
                  >
                    A-Z
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={filter === "ship-ready"}
                    onCheckedChange={() => {
                      setFilter(filter === "ship-ready" ? "all" : "ship-ready")
                      setPage(1)
                    }}
                  >
                    Ship Ready
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={filter === "pre-order"}
                    onCheckedChange={() => {
                      setFilter(filter === "pre-order" ? "all" : "pre-order")
                      setPage(1)
                    }}
                  >
                    Pre-Order
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={filter === "inactive"}
                    onCheckedChange={() => {
                      setFilter(filter === "inactive" ? "all" : "inactive")
                      setPage(1)
                    }}
                  >
                    Inactive
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={filter === "unlisted"}
                    onCheckedChange={() => {
                      setFilter(filter === "unlisted" ? "all" : "unlisted")
                      setPage(1)
                    }}
                  >
                    Unlisted
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={filter === "mixed"}
                    onCheckedChange={() => {
                      setFilter(filter === "mixed" ? "all" : "mixed")
                      setPage(1)
                    }}
                  >
                    Mixed
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={sort === "stock_asc"}
                    onCheckedChange={() => {
                      setSort(sort === "stock_asc" ? "name_asc" : "stock_asc")
                      setPage(1)
                    }}
                  >
                    Stock: low-high
                  </DropdownMenuCheckboxItem>
                  <DropdownMenuCheckboxItem
                    checked={sort === "stock_desc"}
                    onCheckedChange={() => {
                      setSort(sort === "stock_desc" ? "name_asc" : "stock_desc")
                      setPage(1)
                    }}
                  >
                    Stock: high-low
                  </DropdownMenuCheckboxItem>
                </DropdownMenuContent>
              </DropdownMenu>
              {isFilterActive && (
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => {
                    setSearch(null)
                    setFilter("all")
                    setSort("name_asc")
                    setPage(1)
                  }}
                  className="size-11! gap-2 rounded-sm border-neutral-300 bg-white px-5 text-sm font-medium text-neutral-600"
                >
                  <RotateCcw className="size-5" strokeWidth={1.5} />
                </Button>
              )}
            </div>
          </div>

          <div className="@container overflow-clip rounded-t-md border border-primary/50 bg-white">
            {/* The page scrolls, not the table. Sideways scroll is only on when the
                columns don't fit, because it stops the header sticking to the page. */}
            <div className="overflow-x-auto @min-[1180px]:overflow-x-visible">
              <table className="w-full min-w-220 text-left text-sm text-slate-600">
                <thead className="sticky top-0 z-10 bg-primary text-white">
                  <tr>
                    <th className="min-w-72 px-6 py-4 font-medium">Product</th>
                    <th className="px-6 py-4 font-medium">
                      {stockLevels?.active
                        ? "Stock to Sell"
                        : "Stock (Shopify)"}
                    </th>
                    <th className="w-36 px-3 py-4 font-medium">Status</th>
                    <th className="w-36 px-3 py-4 font-medium">
                      Pre-Order Batch
                    </th>
                    <th className="px-6 py-4 font-medium">LTL Status</th>
                    <th className="px-6 py-4 font-medium">RPP Price</th>
                    <th className="px-6 py-4 font-medium">WS$ Price</th>
                    <th className="px-6 py-4 font-medium whitespace-nowrap">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-primary/50">
                  {productsQuery.isLoading && <ProductTableSkeleton />}
                  {!productsQuery.isLoading &&
                    rows.map((group) => {
                      const hasVariants = group.variants.length > 1
                      const isExpanded =
                        !!expandedProducts[group.shopifyProductId]

                      const totalStock = group.variants.reduce(
                        (sum, v) => sum + v.inventory.quantity,
                        0
                      )

                      const minPrice = Math.min(
                        ...group.variants.map((v) => effectivePrice(v))
                      )
                      const maxPrice = Math.max(
                        ...group.variants.map((v) => effectivePrice(v))
                      )
                      const priceRange =
                        minPrice === maxPrice
                          ? `${formatCurrency(minPrice)} USD`
                          : `${formatCurrency(minPrice)} USD - ${formatCurrency(maxPrice)} USD`

                      const minRpp = Math.min(
                        ...group.variants.map((v) => v.retailPrice ?? 0)
                      )
                      const maxRpp = Math.max(
                        ...group.variants.map((v) => v.retailPrice ?? 0)
                      )
                      const rppRange =
                        minRpp === maxRpp
                          ? `${formatCurrency(minRpp)} USD`
                          : `${formatCurrency(minRpp)} USD - ${formatCurrency(maxRpp)} USD`

                      const isUniformCategory = group.variants.every(
                        (v) => v.category === group.variants[0].category
                      )
                      const groupCategory = isUniformCategory
                        ? group.variants[0].category
                        : "mixed"
                      const groupIsUnlisted = group.variants.some((v) =>
                        isUnlistedStatus(v.status)
                      )

                      const singleVariant = !hasVariants
                        ? group.variants[0]
                        : null
                      const singleVariantSpecs = singleVariant
                        ? formatVariantSpecs(singleVariant)
                        : null
                      const inventoryUntracked = group.variants.every(
                        (v) => v.inventory.tracked === false
                      )
                      const awaitingSku = group.variants.some(
                        (v) => v.customLinkState === "awaiting_sku"
                      )
                      const stockDisplay = inventoryUntracked
                        ? "—"
                        : String(totalStock)

                      return (
                        <Fragment key={group.shopifyProductId}>
                          {/* Parent/Main Row */}
                          <tr
                            className={`transition-colors hover:bg-slate-50/50 ${
                              group.isCustom
                                ? "border-l-4 border-l-amber-500"
                                : ""
                            }`}
                          >
                            <td className="min-w-72 px-6 py-4">
                              <div className="flex items-center justify-start gap-6">
                                <div className="relative size-12 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-linear-to-b from-white via-white to-black/5">
                                  {group.images && group.images.length > 1 ? (
                                    <DynamicImageCarousel
                                      images={group.images}
                                      altText={group.title}
                                    />
                                  ) : group.imageUrl ? (
                                    <Image
                                      src={group.imageUrl}
                                      alt={group.title}
                                      fill
                                      className="relative block aspect-square h-auto max-w-full object-cover align-middle transition-opacity duration-200"
                                      unoptimized
                                    />
                                  ) : (
                                    <div className="flex h-full w-full flex-col items-center justify-center bg-linear-to-b from-white via-white to-black/5">
                                      <Boxes
                                        className="size-4 text-neutral-400"
                                        strokeWidth={0.5}
                                      />
                                      <span className="text-[8px] font-light text-neutral-400">
                                        No Image
                                      </span>
                                    </div>
                                  )}
                                </div>
                                <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className="font-medium text-slate-800">
                                      {group.title}
                                    </span>
                                    {group.isCustom && (
                                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-amber-800 uppercase">
                                        Custom
                                      </span>
                                    )}
                                    {groupIsUnlisted && (
                                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase">
                                        Unlisted
                                      </span>
                                    )}
                                  </div>
                                  {awaitingSku && (
                                    <span className="text-xs text-amber-700">
                                      Awaiting SKU
                                    </span>
                                  )}
                                  {singleVariantSpecs && (
                                    <span className="text-xs text-slate-400">
                                      {singleVariantSpecs}
                                    </span>
                                  )}
                                  {hasVariants && (
                                    <span className="text-xs text-slate-400">
                                      {group.variants.length} variants
                                    </span>
                                  )}
                                </div>
                                {hasVariants && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      toggleExpand(group.shopifyProductId)
                                    }
                                    className="flex size-6 cursor-pointer items-center justify-center rounded text-slate-500 hover:bg-slate-100"
                                  >
                                    {isExpanded ? (
                                      <ChevronDown className="size-4" />
                                    ) : (
                                      <ChevronRight className="size-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>
                            <td className="px-6 py-4 font-medium text-slate-800">
                              <StockCell
                                display={stockDisplay}
                                category={groupCategory}
                                variantIds={group.variants.map((v) => v.sku)}
                                stockLevels={stockLevels}
                              />
                            </td>
                            <td className="px-3 py-4">
                              {groupCategory === "mixed" ? (
                                <Button
                                  variant="outline"
                                  disabled
                                  className="h-9! w-32 justify-between border-black/20 bg-white px-2 text-left text-sm text-slate-700 opacity-100 disabled:opacity-100"
                                >
                                  <div className="flex items-center gap-2">
                                    <div
                                      className={`size-2.5 rounded-full ${statusDotClass(groupCategory)}`}
                                    />
                                    <span className="capitalize">
                                      {statusLabel(groupCategory)}
                                    </span>
                                  </div>
                                </Button>
                              ) : (
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button
                                      variant="outline"
                                      disabled={
                                        updateProductStatusMutation.isPending
                                      }
                                      className="h-9! w-32 justify-between border-black/20 bg-white px-2 text-left text-sm text-slate-700 hover:bg-white hover:text-slate-700 disabled:opacity-50"
                                    >
                                      <div className="flex items-center gap-2">
                                        <div
                                          className={`size-2.5 rounded-full ${statusDotClass(groupCategory)}`}
                                        />
                                        <span className="capitalize">
                                          {statusLabel(groupCategory)}
                                        </span>
                                      </div>
                                      <ChevronDown className="size-4 text-slate-400" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent
                                    align="start"
                                    className="w-32 rounded-xl bg-white shadow-lg"
                                  >
                                    {group.variants.some(isAutomatic) ? (
                                      <AutomaticStatusItems
                                        onSelect={(status) =>
                                          handleProductStatusChange(
                                            group.variants[0].originalId,
                                            group.title,
                                            status
                                          )
                                        }
                                      />
                                    ) : (
                                      <>
                                        <DropdownMenuItem
                                          onClick={async () => {
                                            const trackedStock =
                                              group.variants.reduce(
                                                (acc, variant) =>
                                                  variant.inventory.tracked ===
                                                  false
                                                    ? acc
                                                    : acc +
                                                      variant.inventory
                                                        .quantity,
                                                0
                                              )
                                            const allUntracked =
                                              group.variants.every(
                                                (v) =>
                                                  v.inventory.tracked === false
                                              )
                                            if (
                                              !allUntracked &&
                                              trackedStock === 0
                                            ) {
                                              setPendingShipReadyTarget(
                                                group.variants[0].originalId
                                              )
                                              setConfirmShipReadyOpen(true)
                                            } else {
                                              await handleProductStatusChange(
                                                group.variants[0].originalId,
                                                group.title,
                                                "ship_ready"
                                              )
                                            }
                                          }}
                                        >
                                          <div className="flex items-center gap-2">
                                            <div className="size-2.5 rounded-full bg-[#29CE2D]" />
                                            Ship Ready
                                          </div>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            handleProductStatusChange(
                                              group.variants[0].originalId,
                                              group.title,
                                              "pre_order"
                                            )
                                          }
                                        >
                                          <div className="flex items-center gap-2">
                                            <div className="size-2.5 rounded-full bg-[#FF8D28]" />
                                            Pre-Order
                                          </div>
                                        </DropdownMenuItem>
                                        <DropdownMenuItem
                                          onClick={() =>
                                            handleProductStatusChange(
                                              group.variants[0].originalId,
                                              group.title,
                                              "inactive"
                                            )
                                          }
                                        >
                                          <div className="flex items-center gap-2">
                                            <div className="size-2.5 rounded-full bg-[#FF383C]" />
                                            Inactive
                                          </div>
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              )}
                            </td>
                            <td className="px-3 py-4">
                              {singleVariant &&
                              hasBatchControl(singleVariant) ? (
                                hasOpenBatches(singleVariant) ? (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-9 border-[#FF8D28]/40 px-2 text-[#FF8D28]"
                                    onClick={() =>
                                      openBatchModal(singleVariant)
                                    }
                                  >
                                    ●{" "}
                                    {singleVariant.batchSummary?.totalCount ||
                                      0}{" "}
                                    Batch
                                  </Button>
                                ) : (
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="h-9 border-[#FFB56B] px-2 text-[#FF8D28]"
                                    onClick={() =>
                                      openBatchModal(singleVariant)
                                    }
                                  >
                                    No Batch
                                  </Button>
                                )
                              ) : hasVariants &&
                                group.variants.some(hasBatchControl) &&
                                (isUniformCategory || stockLevels?.active) ? (
                                <span className="font-medium text-slate-600">
                                  {group.variants.reduce(
                                    (sum, variant) =>
                                      sum +
                                      (variant.batchSummary?.totalCount || 0),
                                    0
                                  )}{" "}
                                  Batch
                                </span>
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4">
                              {singleVariant ? (
                                <LtlStatusToggle
                                  checked={Boolean(singleVariant.isLtl)}
                                  disabled={updateVariantLtlMutation.isPending}
                                  onCheckedChange={(checked) => {
                                    void handleVariantLtlChange(
                                      singleVariant,
                                      checked
                                    )
                                  }}
                                />
                              ) : (
                                <span className="text-slate-400">—</span>
                              )}
                            </td>
                            <td className="px-6 py-4 font-medium text-slate-600/60">
                              {rppRange}
                            </td>
                            <td className="px-6 py-4 font-medium text-slate-800">
                              {priceRange}
                            </td>
                            <td className="px-4 py-4 whitespace-nowrap">
                              {singleVariant && (
                                <div className="flex items-center justify-start gap-2">
                                  {singleVariant.customLinkState ===
                                    "awaiting_sku" && (
                                    <Button
                                      variant="outline"
                                      size="sm"
                                      className="h-9 border-amber-600 text-amber-700"
                                      onClick={() =>
                                        openLinkSkuModal(singleVariant)
                                      }
                                    >
                                      <Link2 className="size-4" />
                                      Link to Shopify
                                    </Button>
                                  )}
                                  <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-9 border-primary text-primary"
                                    onClick={() => openEditModal(singleVariant)}
                                  >
                                    <Edit2 className="size-4" />
                                    Edit
                                  </Button>
                                </div>
                              )}
                            </td>
                          </tr>

                          {/* Expanded Variant Sub-rows */}
                          {hasVariants &&
                            isExpanded &&
                            group.variants.map((variant) => {
                              const variantName = variantOptionLabel(
                                variant.title,
                                group.title
                              )
                              const variantSpecs = formatVariantSpecs(variant)
                              return (
                                <tr
                                  key={variant.id}
                                  className={
                                    group.isCustom
                                      ? "border-l-4 border-l-amber-500 bg-amber-50/20"
                                      : undefined
                                  }
                                >
                                  <td className="px-6 py-4 pl-12">
                                    <div className="flex items-center gap-3">
                                      <div className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                                      <div className="flex min-w-0 flex-col">
                                        <span className="text-sm text-slate-600">
                                          {variantName}
                                        </span>
                                        {variant.customLinkState ===
                                          "awaiting_sku" && (
                                          <span className="text-xs text-amber-700">
                                            Awaiting SKU
                                          </span>
                                        )}
                                        {variantSpecs && (
                                          <span className="text-xs text-slate-400">
                                            {variantSpecs}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                  <td className="px-6 py-4 text-slate-600">
                                    <StockCell
                                      display={
                                        variant.inventory.tracked === false
                                          ? "—"
                                          : String(variant.inventory.quantity)
                                      }
                                      category={variant.category}
                                      variantIds={[variant.sku]}
                                      stockLevels={stockLevels}
                                    />
                                  </td>
                                  <td className="px-3 py-4">
                                    <DropdownMenu>
                                      <DropdownMenuTrigger asChild>
                                        <Button
                                          variant="outline"
                                          disabled={
                                            updateVariantStatusMutation.isPending
                                          }
                                          className="h-9! w-32 justify-between border-black/20 bg-white px-2 text-left text-sm text-slate-700 hover:bg-white hover:text-slate-700 disabled:opacity-50"
                                        >
                                          <div className="flex items-center gap-2">
                                            <div
                                              className={`size-2 rounded-full ${statusDotClass(variant.category)}`}
                                            />
                                            <span className="capitalize">
                                              {statusLabel(variant.category)}
                                            </span>
                                          </div>
                                          <ChevronDown className="size-4 text-slate-400" />
                                        </Button>
                                      </DropdownMenuTrigger>
                                      <DropdownMenuContent
                                        align="start"
                                        className="w-32 rounded-xl bg-white shadow-lg"
                                      >
                                        {isAutomatic(variant) ? (
                                          <AutomaticStatusItems
                                            onSelect={(status) =>
                                              handleVariantStatusChange(
                                                variant,
                                                status
                                              )
                                            }
                                          />
                                        ) : (
                                          <>
                                            <DropdownMenuItem
                                              onClick={async () => {
                                                if (
                                                  variant.inventory.tracked !==
                                                    false &&
                                                  variant.inventory.quantity ===
                                                    0
                                                ) {
                                                  setConfirmShipReadyOpen(true)
                                                } else {
                                                  await handleVariantStatusChange(
                                                    variant,
                                                    "ship_ready"
                                                  )
                                                }
                                              }}
                                            >
                                              <div className="flex items-center gap-2">
                                                <div className="size-2.5 rounded-full bg-[#29CE2D]" />
                                                Ship Ready
                                              </div>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                              onClick={() =>
                                                handleVariantStatusChange(
                                                  variant,
                                                  "pre_order"
                                                )
                                              }
                                            >
                                              <div className="flex items-center gap-2">
                                                <div className="size-2.5 rounded-full bg-[#FF8D28]" />
                                                Pre-Order
                                              </div>
                                            </DropdownMenuItem>
                                            <DropdownMenuItem
                                              onClick={() =>
                                                handleVariantStatusChange(
                                                  variant,
                                                  "inactive"
                                                )
                                              }
                                            >
                                              <div className="flex items-center gap-2">
                                                <div className="size-2.5 rounded-full bg-[#FF383C]" />
                                                Inactive
                                              </div>
                                            </DropdownMenuItem>
                                          </>
                                        )}
                                      </DropdownMenuContent>
                                    </DropdownMenu>
                                  </td>
                                  <td className="px-3 py-4">
                                    {hasBatchControl(variant) ? (
                                      hasOpenBatches(variant) ? (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          className="h-9 border-[#FF8D28]/40 px-2 text-[#FF8D28]"
                                          onClick={() =>
                                            openBatchModal(variant)
                                          }
                                        >
                                          ●{" "}
                                          {variant.batchSummary?.totalCount ||
                                            0}{" "}
                                          Batch
                                        </Button>
                                      ) : (
                                        <Button
                                          type="button"
                                          variant="outline"
                                          size="sm"
                                          className="h-9 border-[#FFB56B] px-2 text-[#FF8D28]"
                                          onClick={() =>
                                            openBatchModal(variant)
                                          }
                                        >
                                          No Batch
                                        </Button>
                                      )
                                    ) : (
                                      <span className="text-slate-400">—</span>
                                    )}
                                  </td>
                                  <td className="px-6 py-4">
                                    <LtlStatusToggle
                                      checked={Boolean(variant.isLtl)}
                                      disabled={
                                        updateVariantLtlMutation.isPending
                                      }
                                      onCheckedChange={(checked) => {
                                        void handleVariantLtlChange(
                                          variant,
                                          checked
                                        )
                                      }}
                                    />
                                  </td>
                                  <td className="px-6 py-4 font-medium text-slate-600/60">
                                    {formatCurrency(variant.retailPrice ?? 0)}{" "}
                                    USD
                                  </td>
                                  <td className="px-6 py-4 font-medium text-slate-800">
                                    {formatCurrency(effectivePrice(variant))}{" "}
                                    USD
                                  </td>
                                  <td className="px-4 py-4 whitespace-nowrap">
                                    <div className="flex items-center justify-start gap-2">
                                      {variant.customLinkState ===
                                        "awaiting_sku" && (
                                        <Button
                                          variant="outline"
                                          size="sm"
                                          className="h-9 border-amber-600 text-amber-700"
                                          onClick={() =>
                                            openLinkSkuModal(variant)
                                          }
                                        >
                                          <Link2 className="size-4" />
                                          Link to Shopify
                                        </Button>
                                      )}
                                      <Button
                                        variant="outline"
                                        size="sm"
                                        className="h-9 border-primary text-primary"
                                        onClick={() => openEditModal(variant)}
                                      >
                                        <Edit2 className="size-4" />
                                        Edit
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                              )
                            })}
                        </Fragment>
                      )
                    })}

                  {rows.length === 0 && !productsQuery.isLoading && (
                    <tr>
                      <td colSpan={8} className="p-0">
                        <div className="flex h-[calc(100vh-360px)] items-center justify-center">
                          <Empty className="gap-4 border-none">
                            <EmptyMedia variant="icon" className="mb-0">
                              <Search className="size-5 text-primary" />
                            </EmptyMedia>
                            <EmptyHeader>
                              <EmptyTitle>No products found</EmptyTitle>
                              <EmptyDescription>
                                No products found matching your search.
                              </EmptyDescription>
                            </EmptyHeader>
                          </Empty>
                        </div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {totalProducts > PAGE_SIZES[0] && (
            <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
              <div className="flex items-center gap-2 text-sm text-neutral-500">
                <span>Show</span>
                <Select
                  value={pageSize}
                  onValueChange={(value) => {
                    if (value === null) return
                    setPageSize(value)
                    setPage(1, { scroll: true })
                  }}
                >
                  <SelectTrigger
                    aria-label="Products per page"
                    className="w-20 min-w-20"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAGE_SIZES.map((size) => (
                      <SelectItem key={size} value={size}>
                        {size}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span>per page</span>
              </div>

              {totalPages > 1 && (
                <Pagination className="mx-0 w-auto">
                  <PaginationContent>
                    <PaginationItem>
                      <PaginationPrevious
                        onClick={(e) => {
                          e.preventDefault()
                          if (page > 1) setPage(page - 1, { scroll: true })
                        }}
                        className={
                          page <= 1
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                      />
                    </PaginationItem>

                    {paginationItems.map((item, index) =>
                      item === "ellipsis" ? (
                        <PaginationItem key={`ellipsis-${index}`}>
                          <PaginationEllipsis />
                        </PaginationItem>
                      ) : (
                        <PaginationItem key={item}>
                          <PaginationLink
                            onClick={(e) => {
                              e.preventDefault()
                              setPage(item, { scroll: true })
                            }}
                            isActive={page === item}
                            className="cursor-pointer"
                          >
                            {item}
                          </PaginationLink>
                        </PaginationItem>
                      )
                    )}

                    <PaginationItem>
                      <PaginationNext
                        onClick={(e) => {
                          e.preventDefault()
                          if (page < totalPages)
                            setPage(page + 1, { scroll: true })
                        }}
                        className={
                          page >= totalPages
                            ? "pointer-events-none opacity-50"
                            : "cursor-pointer"
                        }
                      />
                    </PaginationItem>
                  </PaginationContent>
                </Pagination>
              )}
            </div>
          )}
        </div>
      </div>

      {selectedProduct && (
        <EditPriceModal
          key={`price-${selectedProduct.sku}`}
          isOpen={editModalOpen}
          onClose={() => setEditModalOpen(false)}
          productName={selectedProduct.title}
          currentPrice={effectivePrice(selectedProduct)}
          variantId={selectedProduct.sku}
        />
      )}

      {linkSkuProduct && (
        <LinkSkuModal
          key={`link-sku-${linkSkuProduct.sku}`}
          isOpen={linkSkuModalOpen}
          onClose={() => {
            setLinkSkuModalOpen(false)
            setLinkSkuProduct(null)
          }}
          productName={linkSkuProduct.title}
          variantId={linkSkuProduct.sku}
        />
      )}

      <DimensionsCsvModal
        isOpen={csvModalOpen}
        onClose={() => setCsvModalOpen(false)}
      />

      <AddCustomProductModal
        isOpen={customProductModalOpen}
        onClose={() => setCustomProductModalOpen(false)}
      />

      {batchVariant ? (
        <ManageBatchModal
          isOpen={manageBatchOpen}
          onClose={() => {
            setManageBatchOpen(false)
            setBatchVariant(null)
          }}
          variantId={batchVariant.sku}
          productName={batchVariant.title}
          freeStock={
            isAutomatic(batchVariant)
              ? stockLevels?.variants[batchVariant.sku]?.free
              : undefined
          }
          storedLabel={(() => {
            const liveProduct = (productsQuery.data?.data ?? []).find(
              (product) => product.sku === batchVariant.sku
            )
            return liveProduct
              ? liveProduct.preorderCustomText
              : batchVariant.preorderCustomText
          })()}
        />
      ) : null}

      <BatchStatusCancelModal
        isOpen={!!pendingStatusChange}
        productName={pendingStatusChange?.productName || ""}
        isPending={
          updateProductStatusMutation.isPending ||
          updateVariantStatusMutation.isPending
        }
        onClose={() => setPendingStatusChange(null)}
        onConfirm={async () => {
          if (!pendingStatusChange) return
          if (
            pendingStatusChange.mode === "product" &&
            pendingStatusChange.productId
          ) {
            await handleProductStatusChange(
              pendingStatusChange.productId,
              pendingStatusChange.productName,
              pendingStatusChange.fulfillment_type,
              true
            )
            return
          }
          if (
            pendingStatusChange.mode === "variant" &&
            pendingStatusChange.variantId
          ) {
            const variant = rows
              .flatMap((group) => group.variants)
              .find((item) => item.sku === pendingStatusChange.variantId)
            if (!variant) return
            await handleVariantStatusChange(
              variant,
              pendingStatusChange.fulfillment_type,
              true
            )
          }
        }}
      />

      <StockWarningModal
        isOpen={confirmShipReadyOpen}
        onClose={() => {
          setPendingShipReadyTarget(null)
          setConfirmShipReadyOpen(false)
        }}
      />
    </Suspense>
  )
}
