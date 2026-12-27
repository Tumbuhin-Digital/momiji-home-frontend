"use client"

import { useState } from "react"

import { Card, CardContent } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

import { cn } from "@/lib/utils"

export const NOTE_FIELDS = [
  {
    key: "preOrderShippingNote",
    label: "Pre-Order Items note",
    help: "Under the Pre-Order Items heading in the shipping section.",
  },
  {
    key: "dueNowNote",
    label: "Due Now note",
    help: "Below the Total Due Now amount.",
  },
  {
    key: "dueLaterNote",
    label: "Due Later note",
    help: "Below the Due Later amount, only when the cart has pre-order items.",
  },
] as const

export type NoteKey = (typeof NOTE_FIELDS)[number]["key"]

type CheckoutNotesTabProps = {
  notes: Record<NoteKey, string>
  disabled: boolean
  onChange: (key: NoteKey, value: string) => void
}

export function CheckoutNotesTab({
  notes,
  disabled,
  onChange,
}: CheckoutNotesTabProps) {
  const [focused, setFocused] = useState<NoteKey | null>(null)

  const previewNote = (key: NoteKey) => (
    <p
      className={cn(
        "-mx-2 mt-1 rounded-md px-2 py-1 text-sm wrap-anywhere whitespace-pre-wrap text-alternate/80 transition-colors",
        focused === key && "bg-primary/20"
      )}
    >
      {notes[key].trim() || "(empty)"}
    </p>
  )

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)]">
      <Card className="rounded-xl border-neutral-200 shadow-sm">
        <CardContent className="space-y-6 p-6">
          {NOTE_FIELDS.map(({ key, label, help }) => {
            const isEmpty = !notes[key].trim()
            return (
              <div key={key} className="space-y-2">
                <Label htmlFor={key}>{label}</Label>
                <Textarea
                  id={key}
                  value={notes[key]}
                  onChange={(e) => onChange(key, e.target.value)}
                  onFocus={() => setFocused(key)}
                  onBlur={() => setFocused(null)}
                  disabled={disabled}
                  rows={3}
                  aria-invalid={isEmpty ? true : undefined}
                  aria-describedby={`${key}-help`}
                />
                <div id={`${key}-help`} className="space-y-1">
                  {isEmpty && (
                    <p className="text-sm text-red-700">
                      This note is required.
                    </p>
                  )}
                  <p className="text-xs text-alternate/70">{help}</p>
                </div>
              </div>
            )
          })}
        </CardContent>
      </Card>

      <div>
        <p className="mb-2 text-sm font-medium text-alternate">
          Checkout preview
        </p>
        <div className="space-y-4 rounded-xl border border-neutral-200 bg-white p-5 text-black">
          <div>
            <p className="font-medium">Pre-Order Items</p>
            {previewNote("preOrderShippingNote")}
          </div>
          <div className="border-t border-neutral-200 pt-4">
            <p className="flex justify-between gap-3 text-xl font-medium">
              <span>Total Due now</span>
              <span>$84.00</span>
            </p>
            {previewNote("dueNowNote")}
          </div>
          <div>
            <p className="flex justify-between gap-3 text-xl font-medium">
              <span>Due Later</span>
              <span>$126.00</span>
            </p>
            {previewNote("dueLaterNote")}
          </div>
        </div>
        <p className="mt-2 text-xs text-alternate/70">Sample amounts.</p>
      </div>
    </div>
  )
}
