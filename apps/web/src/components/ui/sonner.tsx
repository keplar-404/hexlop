"use client"

import { Toaster as Sonner, toast, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, CircleAlertIcon, Loader2Icon } from "lucide-react"

// The same message can be shown twice, one hidden exactly behind the other: closing one would look
// like the x did nothing, so it closes every copy.
const closeCopies = (e: React.MouseEvent) => {
  const el = e.target as Element
  if (!el.closest("[data-close-button]")) return
  const text = el.closest("[data-sonner-toast]")?.querySelector("[data-title]")?.textContent
  for (const t of toast.getToasts())
    if ("title" in t && t.title === text) toast.dismiss(t.id)
}

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <div className="contents" onClick={closeCopies}>
    <Sonner
      theme="dark"
      className="toaster group"
      closeButton
      icons={{
        success: (
          <CircleCheckIcon className="size-4" />
        ),
        info: (
          <InfoIcon className="size-4" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4" />
        ),
        error: (
          <CircleAlertIcon className="size-4" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin" />
        ),
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast",
          // A bigger target than the 20px circle.
          closeButton: "before:absolute before:-inset-2.5",
        },
      }}
      {...props}
    />
    </div>
  )
}

export { Toaster }
