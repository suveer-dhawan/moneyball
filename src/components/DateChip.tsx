"use client";

import { Calendar } from "lucide-react";
import { daysAgoStr, relativeDayLabel, toLocalDateStr } from "@/lib/dates";

/** Date pill backed by a native date input; allows backdating up to 60 days. */
export default function DateChip({
  value,
  onChange,
  quiet = false,
}: {
  value: string;
  onChange: (value: string) => void;
  /** Text-only style, for inline detail rows. */
  quiet?: boolean;
}) {
  const label = relativeDayLabel(value);
  return (
    <label
      className={`relative flex shrink-0 items-center gap-1.5 rounded-full focus-within:ring-2 focus-within:ring-focus-ring ${
        quiet ? "min-h-11 px-2.5 active:bg-pressed" : "min-h-10 bg-surface-card px-3.5 text-sm font-medium text-fg-secondary"
      }`}
    >
      <Calendar size={16} aria-hidden="true" />
      <span>{label}</span>
      <input
        type="date"
        aria-label={`Date, ${label}`}
        value={value}
        min={daysAgoStr(60)}
        max={toLocalDateStr(new Date())}
        onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </label>
  );
}
