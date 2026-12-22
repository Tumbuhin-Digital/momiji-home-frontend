"use client"

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

export interface BatchConfirmTarget {
  action: "close" | "cancel"
  batchId: string
  batchName: string
  /** Queued batch that becomes active once the current one is closed. */
  nextBatchName?: string
}

interface BatchConfirmDialogProps {
  isOpen: boolean
  isPending: boolean
  onConfirm: () => void
  onDismiss: () => void
  target: BatchConfirmTarget | null
}

function consequence(target: BatchConfirmTarget) {
  if (target.action === "cancel") {
    return "It will be removed from the queue and will not become active."
  }
  if (target.nextBatchName) {
    return `"${target.nextBatchName}" will become the active batch.`
  }
  return "There is no queued batch, so pre-orders will continue without a quantity limit."
}

export function BatchConfirmDialog({
  isOpen,
  isPending,
  onConfirm,
  onDismiss,
  target,
}: BatchConfirmDialogProps) {
  const actionLabel =
    target?.action === "cancel" ? "Cancel Batch" : "Close Batch"

  return (
    <AlertDialog
      open={isOpen}
      onOpenChange={(open) => !open && !isPending && onDismiss()}
    >
      <AlertDialogPopup className="sm:max-w-md">
        <AlertDialogHeader>
          <AlertDialogTitle className="leading-snug">
            {target?.action === "cancel" ? "Cancel" : "Close"} &quot;
            {target?.batchName}&quot;?
          </AlertDialogTitle>
          <AlertDialogDescription className="leading-relaxed">
            {target ? consequence(target) : null} This cannot be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter variant="bare">
          <AlertDialogClose
            disabled={isPending}
            render={<Button variant="outline" size="lg" />}
          >
            Keep Batch
          </AlertDialogClose>
          <Button
            type="button"
            variant="destructive"
            size="lg"
            loading={isPending}
            onClick={onConfirm}
          >
            {actionLabel}
          </Button>
        </AlertDialogFooter>
      </AlertDialogPopup>
    </AlertDialog>
  )
}
