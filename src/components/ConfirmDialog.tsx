"use client";

import { useState } from "react";
import Sheet from "./Sheet";

export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Delete",
  cancelLabel = "Cancel",
  destructive = true,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  // Keep the last text while the sheet animates out, after the caller clears its target.
  const [shown, setShown] = useState({ title, message });
  if (open && (shown.title !== title || shown.message !== message)) setShown({ title, message });

  return (
    <Sheet open={open} onClose={onCancel} title={shown.title} description={shown.message} showClose={false}>
      <div className="flex gap-2 px-4 pb-6 pt-3">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[52px] flex-1 rounded-xl bg-surface-card text-[17px] font-semibold text-fg-base transition-colors active:bg-pressed"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`min-h-[52px] flex-1 rounded-xl text-[17px] font-semibold active:opacity-80 ${
            destructive ? "bg-destructive-bg text-destructive-fg" : "bg-action text-fg-on-action"
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Sheet>
  );
}
