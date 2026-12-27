"use client"

import { useState } from "react"

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Spinner } from "@/components/ui/spinner"
import { Textarea } from "@/components/ui/textarea"

import { cn } from "@/lib/utils"

export const STORE_MESSAGE_ID = "store-closed-message"

type StoreStatusTabProps = {
  isClosed: boolean
  message: string
  error?: string
  disabled: boolean
  isUpdatingStatus: boolean
  onMessageChange: (value: string) => void
  /** Returns false when the message is empty, so the dialog stays shut. */
  onBeforeClose: () => boolean
  /** Resolves to true when the new status was saved. */
  onStatusChange: (closed: boolean) => Promise<boolean>
}

export function StoreStatusTab({
  isClosed,
  message,
  error,
  disabled,
  isUpdatingStatus,
  onMessageChange,
  onBeforeClose,
  onStatusChange,
}: StoreStatusTabProps) {
  const [isConfirmOpen, setIsConfirmOpen] = useState(false)

  const handleConfirm = async () => {
    if (await onStatusChange(true)) setIsConfirmOpen(false)
  }

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <div className="space-y-6">
        <Card className="rounded-xl border-neutral-200 shadow-sm">
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className={cn(
                  "size-3 shrink-0 rounded-full",
                  isClosed ? "bg-red-600" : "bg-emerald-700"
                )}
              />
              <div>
                <h2 className="text-lg font-medium text-alternate">
                  {isClosed ? "Store is closed" : "Store is open"}
                </h2>
                <p className="text-sm text-alternate/70">
                  {isClosed
                    ? "Customers can browse but cannot pay."
                    : "Customers can check out as usual."}
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="lg"
              variant={isClosed ? "default" : "outline"}
              className={cn(
                isClosed &&
                  "border-[#2E7F9C] bg-[#2E7F9C] hover:bg-[#2E7F9C]/90"
              )}
              disabled={disabled}
              onClick={() => {
                if (isClosed) void onStatusChange(false)
                else if (onBeforeClose()) setIsConfirmOpen(true)
              }}
            >
              {isUpdatingStatus && <Spinner />}
              {isClosed ? "Reopen store" : "Close store"}
            </Button>
          </CardContent>
        </Card>

        <Card className="rounded-xl border-neutral-200 shadow-sm">
          <CardContent className="space-y-2 p-6">
            <Label htmlFor={STORE_MESSAGE_ID}>Message when closed</Label>
            <Textarea
              id={STORE_MESSAGE_ID}
              value={message}
              onChange={(e) => onMessageChange(e.target.value)}
              disabled={disabled}
              rows={3}
              aria-invalid={error ? true : undefined}
              aria-describedby={`${STORE_MESSAGE_ID}-help`}
            />
            <div id={`${STORE_MESSAGE_ID}-help`} className="space-y-1">
              {error && <p className="text-sm text-red-700">{error}</p>}
              <p className="text-xs text-alternate/70">
                Customers see this above the checkout button while the store is
                closed.
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <div>
        <p className="mb-2 text-sm font-medium text-alternate">
          Checkout while closed
        </p>
        <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-sm wrap-anywhere whitespace-pre-wrap text-destructive">
            {message.trim() || "(empty)"}
          </p>
          <div className="rounded-sm bg-primary p-3 text-center font-medium text-primary-foreground uppercase opacity-64">
            Checkout unavailable
          </div>
        </div>
      </div>

      <AlertDialog
        open={isConfirmOpen}
        onOpenChange={(open) => {
          if (!isUpdatingStatus) setIsConfirmOpen(open)
        }}
      >
        <AlertDialogContent className="sm:max-w-md">
          <AlertDialogHeader>
            <AlertDialogTitle>Close the store?</AlertDialogTitle>
            <AlertDialogDescription>
              Customers can still browse, but nobody can pay until you reopen.
              They will see:
            </AlertDialogDescription>
          </AlertDialogHeader>
          <p className="mx-6 mb-6 rounded-lg bg-card p-3 text-sm wrap-anywhere whitespace-pre-wrap text-alternate">
            {message.trim()}
          </p>
          <AlertDialogFooter>
            <AlertDialogClose
              render={
                <Button
                  variant="outline"
                  size="lg"
                  disabled={isUpdatingStatus}
                />
              }
            >
              Keep open
            </AlertDialogClose>
            <Button
              type="button"
              variant="destructive"
              size="lg"
              onClick={handleConfirm}
              disabled={isUpdatingStatus}
            >
              {isUpdatingStatus && <Spinner />}
              Close store
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
