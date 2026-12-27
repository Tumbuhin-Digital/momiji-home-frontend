"use client"

import { useEffect, useState } from "react"
import { flushSync } from "react-dom"

import { Settings } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { Tabs, TabsList, TabsPanel, TabsTab } from "@/components/ui/tabs"
import { toastManager } from "@/components/ui/toast"

import {
  CheckoutNotesTab,
  NOTE_FIELDS,
} from "@/components/features/settings/checkout-notes-tab"
import {
  STORE_MESSAGE_ID,
  StoreStatusTab,
} from "@/components/features/settings/store-status-tab"
import { DefaultWarehousesCard } from "@/components/features/settings/default-warehouses-card"
import { WarehouseCard } from "@/components/features/settings/warehouse-card"
import {
  hasCompleteAddress,
  toWarehouseForm,
  toWarehouseInput,
  validateWarehouse,
  WAREHOUSE_LABELS,
  warehouseFieldId,
} from "@/components/features/settings/warehouse-form"
import {
  useSetDefaultWarehouse,
  useSettings,
  useUpdateCheckoutNotes,
  useUpdateWarehouse,
  useWarehouses,
} from "@/hooks/use-settings"

import type {
  WarehouseField,
  WarehouseForm,
} from "@/components/features/settings/warehouse-form"
import type {
  CheckoutNotes,
  UpdateCheckoutNotesInput,
  Warehouse,
  WarehouseCode,
  WarehouseSegment,
} from "@/types/settings"

type TabValue = "store" | "notes" | "warehouses"
type TextDraft = Partial<Omit<CheckoutNotes, "storeClosed">>
type DefaultDrafts = Partial<Record<WarehouseSegment, WarehouseCode>>
type WarehouseDrafts = Partial<Record<WarehouseCode, Partial<WarehouseForm>>>

function errorMessage(error: unknown, fallback: string): string {
  return (
    (error as { response?: { data?: { message?: string } } })?.response?.data
      ?.message || fallback
  )
}

function notifySaved(description: string) {
  toastManager.add({ title: "Saved", description, type: "success" })
}

function notifyError(description: string) {
  toastManager.add({ title: "Error", description, type: "error" })
}

function toPayload(settings: CheckoutNotes): UpdateCheckoutNotesInput {
  return {
    dueNowNote: settings.dueNowNote.trim(),
    dueLaterNote: settings.dueLaterNote.trim(),
    preOrderShippingNote: settings.preOrderShippingNote.trim(),
    storeClosed: settings.storeClosed,
    storeClosedMessage: settings.storeClosedMessage.trim(),
  }
}

export default function SettingsClient() {
  const settingsQuery = useSettings()
  const warehousesQuery = useWarehouses()

  if (settingsQuery.isLoading || warehousesQuery.isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center p-6">
        <Spinner className="size-8" />
      </div>
    )
  }

  // Never show empty fields for a failed load: saving them would wipe the data.
  if (!settingsQuery.data || !warehousesQuery.data) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-alternate">Settings could not be loaded.</p>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            void settingsQuery.refetch()
            void warehousesQuery.refetch()
          }}
        >
          Try again
        </Button>
      </div>
    )
  }

  return (
    <SettingsForm
      settings={settingsQuery.data}
      warehouses={warehousesQuery.data}
    />
  )
}

function SettingsForm({
  settings,
  warehouses,
}: {
  settings: CheckoutNotes
  warehouses: Warehouse[]
}) {
  const updateSettings = useUpdateCheckoutNotes()
  const updateWarehouse = useUpdateWarehouse()
  const setDefault = useSetDefaultWarehouse()

  const [tab, setTab] = useState<TabValue>("store")
  const [textDraft, setTextDraft] = useState<TextDraft>({})
  const [warehouseDrafts, setWarehouseDrafts] = useState<WarehouseDrafts>({})
  const [defaultDrafts, setDefaultDrafts] = useState<DefaultDrafts>({})
  const [openWarehouse, setOpenWarehouse] = useState<WarehouseCode | null>(null)
  const [showErrors, setShowErrors] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)

  const current: CheckoutNotes = { ...settings, ...textDraft }
  const isMessageDirty =
    current.storeClosedMessage !== settings.storeClosedMessage
  const isNotesDirty = NOTE_FIELDS.some(
    ({ key }) => current[key] !== settings[key]
  )

  const warehouseItems = warehouses.map((warehouse) => {
    const saved = toWarehouseForm(warehouse)
    const form = { ...saved, ...warehouseDrafts[warehouse.code] }
    const isDirty = (Object.keys(saved) as WarehouseField[]).some(
      (field) => form[field] !== saved[field]
    )
    return { warehouse, form, isDirty, errors: validateWarehouse(form) }
  })
  const savedDefaults: DefaultDrafts = {
    pre_order: warehouses.find((item) => item.isDefault)?.code,
    ship_ready: warehouses.find((item) => item.isShipReadyDefault)?.code,
  }
  const currentDefaults: DefaultDrafts = { ...savedDefaults, ...defaultDrafts }
  const dirtyDefaults = (["pre_order", "ship_ready"] as const).filter(
    (segment) => currentDefaults[segment] !== savedDefaults[segment]
  )
  const dirtyWarehouses = warehouseItems.filter((item) => item.isDirty)

  const unsaved = [
    ...(isMessageDirty ? ["Store message"] : []),
    ...(isNotesDirty ? ["Checkout notes"] : []),
    ...dirtyWarehouses.map(({ warehouse }) => WAREHOUSE_LABELS[warehouse.code]),
    ...(dirtyDefaults.length > 0 ? ["Default warehouses"] : []),
  ]
  const isDirty = unsaved.length > 0
  const isBusy = isSaving || isUpdatingStatus
  const isMessageEmpty = !current.storeClosedMessage.trim()

  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [isDirty])

  const changeText = (key: keyof TextDraft, value: string) =>
    setTextDraft((prev) => ({ ...prev, [key]: value }))

  const goToField = (
    nextTab: TabValue,
    fieldId: string,
    warehouse?: WarehouseCode
  ) => {
    flushSync(() => {
      setShowErrors(true)
      setTab(nextTab)
      if (warehouse) setOpenWarehouse(warehouse)
    })
    document.getElementById(fieldId)?.focus()
  }

  /** Moves to the first invalid field; returns false when there is one. */
  const validate = (): boolean => {
    if (isMessageDirty && settings.storeClosed && isMessageEmpty) {
      goToField("store", STORE_MESSAGE_ID)
      return false
    }
    // The API saves message and notes together and rejects empty notes.
    if (isMessageDirty || isNotesDirty) {
      const empty = NOTE_FIELDS.find(({ key }) => !current[key].trim())
      if (empty) {
        goToField("notes", empty.key)
        return false
      }
    }
    for (const { warehouse, errors } of dirtyWarehouses) {
      const field = Object.keys(errors)[0] as WarehouseField | undefined
      if (field) {
        goToField(
          "warehouses",
          warehouseFieldId(warehouse.code, field),
          warehouse.code
        )
        return false
      }
    }
    return true
  }

  const handleSave = async () => {
    if (!validate()) return

    setIsSaving(true)
    let failed = false

    if (isMessageDirty || isNotesDirty) {
      try {
        await updateSettings.mutateAsync(toPayload(current))
        setTextDraft({})
      } catch (error: unknown) {
        failed = true
        notifyError(errorMessage(error, "Failed to update checkout text"))
      }
    }

    for (const { warehouse, form } of dirtyWarehouses) {
      const label = WAREHOUSE_LABELS[warehouse.code]
      try {
        await updateWarehouse.mutateAsync({
          code: warehouse.code,
          input: toWarehouseInput(form),
        })
        setWarehouseDrafts((prev) => ({ ...prev, [warehouse.code]: undefined }))
        setOpenWarehouse((prev) => (prev === warehouse.code ? null : prev))
      } catch (error: unknown) {
        failed = true
        notifyError(errorMessage(error, `Failed to update ${label}`))
      }
    }

    // After the warehouses: a new default needs its address saved first.
    for (const segment of dirtyDefaults) {
      const code = currentDefaults[segment]
      if (!code) continue
      try {
        await setDefault.mutateAsync({ segment, code })
        setDefaultDrafts((prev) => ({ ...prev, [segment]: code }))
      } catch (error: unknown) {
        failed = true
        notifyError(
          errorMessage(error, "Failed to change the default warehouse")
        )
      }
    }

    setIsSaving(false)
    if (!failed) {
      setDefaultDrafts({})
      setShowErrors(false)
      notifySaved(`${unsaved.join(", ")} updated`)
    }
  }

  const handleDiscard = () => {
    setTextDraft({})
    setWarehouseDrafts({})
    setDefaultDrafts({})
    setShowErrors(false)
  }

  const handleStatusChange = async (closed: boolean): Promise<boolean> => {
    setIsUpdatingStatus(true)
    try {
      // Built from the saved settings so unsaved notes are not published.
      await updateSettings.mutateAsync(
        toPayload({
          ...settings,
          storeClosed: closed,
          storeClosedMessage: closed
            ? current.storeClosedMessage
            : settings.storeClosedMessage,
        })
      )
      if (closed) {
        setTextDraft((prev) => {
          const next = { ...prev }
          delete next.storeClosedMessage
          return next
        })
      }
      notifySaved(closed ? "Store closed" : "Store reopened")
      return true
    } catch (error: unknown) {
      notifyError(errorMessage(error, "Failed to update store status"))
      return false
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const tabs: { value: TabValue; label: string; isDirty: boolean }[] = [
    { value: "store", label: "Store status", isDirty: isMessageDirty },
    { value: "notes", label: "Checkout notes", isDirty: isNotesDirty },
    {
      value: "warehouses",
      label: "Warehouses",
      isDirty: dirtyWarehouses.length > 0 || dirtyDefaults.length > 0,
    },
  ]

  return (
    <div className="flex max-w-6xl flex-col gap-5 p-4 pb-36 sm:p-6 sm:pb-28">
      <div className="flex items-center gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10">
          <Settings className="size-6 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-medium text-alternate">Settings</h1>
          <p className="text-sm text-alternate/70">
            Store status, checkout text, and ship-from addresses.
          </p>
        </div>
      </div>

      <Tabs
        value={tab}
        onValueChange={(value) => setTab(value as TabValue)}
        className="gap-6"
      >
        <TabsList
          variant="underline"
          className="w-full justify-start border-b border-neutral-200 sm:gap-x-3"
        >
          {tabs.map(({ value, label, isDirty: isTabDirty }) => (
            <TabsTab
              key={value}
              value={value}
              className="grow-0 px-1.5 text-sm sm:px-2.5"
            >
              {label}
              {isTabDirty && (
                <span className="size-1.5 rounded-full bg-amber-700">
                  <span className="sr-only">Unsaved changes</span>
                </span>
              )}
            </TabsTab>
          ))}
        </TabsList>

        <TabsPanel value="store">
          <StoreStatusTab
            isClosed={settings.storeClosed}
            message={current.storeClosedMessage}
            error={
              isMessageEmpty && (settings.storeClosed || showErrors)
                ? "Write a message for customers before closing the store."
                : undefined
            }
            disabled={isBusy}
            isUpdatingStatus={isUpdatingStatus}
            onMessageChange={(value) => changeText("storeClosedMessage", value)}
            onBeforeClose={() => {
              if (isMessageEmpty) goToField("store", STORE_MESSAGE_ID)
              return !isMessageEmpty
            }}
            onStatusChange={handleStatusChange}
          />
        </TabsPanel>

        <TabsPanel value="notes">
          <CheckoutNotesTab
            notes={current}
            disabled={isBusy}
            onChange={changeText}
          />
        </TabsPanel>

        <TabsPanel value="warehouses" className="max-w-3xl space-y-4">
          <DefaultWarehousesCard
            values={currentDefaults}
            options={warehouseItems.map(({ warehouse, form }) => ({
              code: warehouse.code,
              name: form.name,
              isComplete: hasCompleteAddress(form),
            }))}
            disabled={isBusy}
            onChange={(segment, code) =>
              setDefaultDrafts((prev) => ({ ...prev, [segment]: code }))
            }
          />
          {warehouseItems.map(({ warehouse, form, errors }) => (
            <WarehouseCard
              key={warehouse.code}
              warehouse={warehouse}
              form={form}
              errors={showErrors ? errors : {}}
              isOpen={openWarehouse === warehouse.code}
              takenLocationIds={warehouseItems
                .filter((item) => item.warehouse.code !== warehouse.code)
                .flatMap((item) => [
                  item.warehouse.shopifyLocationId ?? "",
                  item.form.shopifyLocationId,
                ])
                .filter(Boolean)}
              disabled={isBusy}
              onToggle={() =>
                setOpenWarehouse((prev) =>
                  prev === warehouse.code ? null : warehouse.code
                )
              }
              onChange={(field, value) =>
                setWarehouseDrafts((prev) => ({
                  ...prev,
                  [warehouse.code]: {
                    ...prev[warehouse.code],
                    [field]: value,
                  },
                }))
              }
            />
          ))}
        </TabsPanel>
      </Tabs>

      {isDirty && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-white px-4 py-3 shadow-[0_-4px_16px_rgb(0_0_0/0.06)] sm:px-6 xl:left-64">
          <div className="flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-alternate" role="status">
              Unsaved: {unsaved.join(", ")}
            </p>
            <div className="flex gap-3">
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={handleDiscard}
                disabled={isBusy}
              >
                Discard
              </Button>
              <Button
                type="button"
                size="lg"
                onClick={handleSave}
                disabled={isBusy}
                className="border-[#2E7F9C] bg-[#2E7F9C] hover:bg-[#2E7F9C]/90"
              >
                {isSaving && <Spinner />}
                {isSaving ? "Saving..." : "Save changes"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
