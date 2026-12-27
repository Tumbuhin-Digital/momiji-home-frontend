import { apiClient } from "@/lib/api"
import {
  mapProductDetailToDomain,
  mapProductListItemToDomain,
} from "@/lib/domain/product.adapter"

import type { BaseResponse, PaginatedResult } from "@/types/core"
import type {
  AddProductVariantsRequest,
  CreateCustomProductRequest,
  Product,
  ProductDto,
  ProductQueryParams,
  UpdateProductStatusRequest,
  UpdateVariantBatchLabelRequest,
  UpdateVariantCustomTextRequest,
  UpdateVariantPriceRequest,
  UpdateVariantStatusRequest,
  UpdateVariantLtlRequest,
  LinkCustomVariantSkuRequest,
  StockLevels,
} from "@/types/products"

async function getProducts(
  params: ProductQueryParams = {}
): Promise<PaginatedResult<Product>> {
  const response = await apiClient.get<
    BaseResponse<PaginatedResult<ProductDto>>
  >("/products", { params })
  if (response.data) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawItems = (response.data as any).products ?? response.data.data ?? []
    return {
      data: rawItems.flatMap(mapProductListItemToDomain),
      limit: response.data.limit,
      page: response.data.page,
      total: response.data.total,
      totalPages: response.data.totalPages,
    }
  }
  return { data: [], limit: 0, page: 1, total: 0, totalPages: 1 }
}

async function getCatalogProducts(
  params: ProductQueryParams = {}
): Promise<PaginatedResult<Product>> {
  const response = await apiClient.get<
    BaseResponse<PaginatedResult<ProductDto>>
  >("/products/catalog", { params })
  if (response.data) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawItems = (response.data as any).products ?? response.data.data ?? []
    const mapped = rawItems.flatMap(mapProductListItemToDomain)
    const filtered = mapped.filter(
      (p: Product) =>
        !params.fulfillment_type ||
        (params.fulfillment_type === "ship_ready" &&
          p.category === "ship-ready") ||
        (params.fulfillment_type === "pre_order" &&
          p.category === "pre-order") ||
        (params.fulfillment_type === "inactive" &&
          p.category === "inactive")
    )
    return {
      data: filtered,
      limit: response.data.limit,
      page: response.data.page,
      total: response.data.total,
      totalPages: response.data.totalPages,
    }
  }
  return { data: [], limit: 0, page: 1, total: 0, totalPages: 1 }
}

async function getProductById(productId: string): Promise<Product | null> {
  try {
    const response = await apiClient.get<BaseResponse<ProductDto>>(
      `/products/${productId}`
    )
    return response.data ? mapProductDetailToDomain(response.data) : null
  } catch (error) {
    throw error
  }
}

async function updateProductBatch(
  productId: string,
  input: UpdateVariantBatchLabelRequest
): Promise<void> {
  await apiClient.patch<BaseResponse<void>>(
    `/products/${productId}/batch`,
    input
  )
}

async function getStockLevels(): Promise<StockLevels> {
  const response = await apiClient.get<BaseResponse<StockLevels>>(
    "/stock-levels"
  )
  if (!response.data) {
    throw new Error("Failed to load stock levels")
  }
  return response.data
}

async function updateProductStatus(
  productId: string,
  input: UpdateProductStatusRequest
): Promise<void> {
  await apiClient.patch<BaseResponse<void>>(
    `/products/${productId}/status`,
    input
  )
}

async function updateVariantPrice(
  variantId: string,
  input: UpdateVariantPriceRequest
): Promise<void> {
  await apiClient.patch<BaseResponse<void>>(`/products/variant/price`, {
    variant_id: variantId,
    ...input,
  })
}

async function updateVariantCustomText(
  input: UpdateVariantCustomTextRequest
): Promise<void> {
  await apiClient.patch<BaseResponse<void>>(
    "/products/variant/batch-label",
    input
  )
}

async function updateVariantStatus(
  input: UpdateVariantStatusRequest
): Promise<void> {
  await apiClient.patch<BaseResponse<void>>(`/products/variant/status`, input)
}

async function updateVariantLtl(
  input: UpdateVariantLtlRequest
): Promise<void> {
  await apiClient.patch<BaseResponse<void>>(`/products/variant/ltl`, input)
}

async function linkCustomVariantSku(
  input: LinkCustomVariantSkuRequest
): Promise<void> {
  await apiClient.patch<BaseResponse<void>>(
    `/products/variant/link-sku`,
    input
  )
}

async function getProductVariants(productId: string): Promise<Product[]> {
  const response = await apiClient.get<BaseResponse<ProductDto>>(
    `/products/${productId}`
  )
  return response.data ? mapProductListItemToDomain(response.data) : []
}

async function downloadDimensionsTemplate(): Promise<Blob> {
  return await apiClient.get<Blob>("/products/variants/dimensions/template", {
    responseType: "blob",
  })
}

async function importDimensions(file: File): Promise<void> {
  const formData = new FormData()
  formData.append("file", file)
  await apiClient.post("/products/variants/dimensions/import", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  })
}

async function createCustomProduct(
  input: CreateCustomProductRequest
): Promise<ProductDto> {
  const formData = new FormData()
  formData.append("title", input.title)
  formData.append("idempotency_key", input.idempotency_key)
  formData.append("variants", JSON.stringify(input.variants))
  if (input.internal_note) {
    formData.append("internal_note", input.internal_note)
  }
  if (input.reference_image_url) {
    formData.append("reference_image_url", input.reference_image_url)
  }
  if (input.reference_image) {
    formData.append("reference_image", input.reference_image)
  }
  const response = await apiClient.post<BaseResponse<ProductDto>>(
    "/products/custom",
    formData,
    { headers: { "Content-Type": "multipart/form-data" } }
  )
  if (!response.data) {
    throw new Error("Failed to create custom product")
  }
  return response.data
}

async function addProductVariants(
  input: AddProductVariantsRequest
): Promise<ProductDto> {
  const response = await apiClient.post<BaseResponse<ProductDto>>(
    `/products/${input.product_id}/variants`,
    {
      idempotency_key: input.idempotency_key,
      variants: input.variants,
    }
  )
  if (!response.data) {
    throw new Error("Failed to add product variants")
  }
  return response.data
}

export const productsService = {
  addProductVariants,
  createCustomProduct,
  downloadDimensionsTemplate,
  getCatalogProducts,
  getProductById,
  getProductVariants,
  getProducts,
  importDimensions,
  linkCustomVariantSku,
  updateProductBatch,
  getStockLevels,
  updateProductStatus,
  updateVariantCustomText,
  updateVariantLtl,
  updateVariantPrice,
  updateVariantStatus,
}
