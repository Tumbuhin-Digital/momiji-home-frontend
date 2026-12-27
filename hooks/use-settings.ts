"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query/query-keys"
import { settingsService } from "@/lib/services/settings.service"

import type { UpdateCheckoutNotesInput, UpdateWarehouseInput, Warehouse, WarehouseCode, WarehouseSegment } from "@/types/settings"

export function useCheckoutNotes() {
  return useQuery({
    queryKey: queryKeys.settings.checkoutNotes(),
    queryFn: () => settingsService.getCheckoutNotes(),
    staleTime: 5 * 60 * 1000,
  })
}

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings.admin(),
    queryFn: () => settingsService.getSettings(),
  })
}

export function useUpdateCheckoutNotes() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (input: UpdateCheckoutNotesInput) =>
      settingsService.updateSettings(input),
    onSuccess: (settings) => {
      queryClient.setQueryData(queryKeys.settings.admin(), settings)
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.all })
    },
  })
}

export function useWarehouses() {
  return useQuery({
    queryKey: queryKeys.settings.warehouses(),
    queryFn: () => settingsService.getWarehouses(),
  })
}

export function useShopifyLocations() {
  return useQuery({
    queryKey: queryKeys.settings.shopifyLocations(),
    queryFn: () => settingsService.getShopifyLocations(),
    staleTime: 60 * 1000,
    meta: { suppressErrorToast: true },
  })
}

export function useUpdateWarehouse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      code,
      input,
    }: {
      code: WarehouseCode
      input: UpdateWarehouseInput
    }) => settingsService.updateWarehouse(code, input),
    onSuccess: (updated) => {
      queryClient.setQueryData<Warehouse[]>(
        queryKeys.settings.warehouses(),
        (warehouses) =>
          warehouses?.map((warehouse) =>
            warehouse.code === updated.code ? updated : warehouse
          )
      )
      queryClient.invalidateQueries({ queryKey: queryKeys.settings.warehouses() })
    },
  })
}

export function useSetDefaultWarehouse() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      segment,
      code,
    }: {
      segment: WarehouseSegment
      code: WarehouseCode
    }) => settingsService.setDefaultWarehouse(segment, code),
    onSuccess: (warehouses) => {
      queryClient.setQueryData(queryKeys.settings.warehouses(), warehouses)
    },
  })
}
