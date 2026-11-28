"use client";

import { ChevronRight } from "lucide-react";

/** A money row (expense or income) for use inside a ListGroup. Tapping opens it. */
export default function TransactionRow({
  title,
  subtitle,
  amount,
  tone = "default",
  badge,
  onPress,
}: {
  title: string;
  subtitle?: string;
  /** Pre-formatted amount, e.g. formatAUD(tx.amount). */
  amount: string;
  tone?: "default" | "positive";
  /** Short status label next to the subtitle, e.g. "Work - owed". */
  badge?: string;
  onPress?: () => void;
}) {
  const body = (
    <>
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-base text-fg-base">{title}</span>
        {(subtitle || badge) && (
          <span className="flex min-w-0 items-center gap-1.5 text-sm text-fg-secondary">
            {badge && (
              <span className="shrink-0 rounded-md bg-surface-inset px-1.5 text-xs font-medium leading-5 text-fg-secondary">{badge}</span>
            )}
            {subtitle && <span className="truncate">{subtitle}</span>}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-center gap-1">
        <span className={`text-base font-medium tabular-nums ${tone === "positive" ? "text-positive-fg" : "text-fg-base"}`}>{amount}</span>
        {onPress && <ChevronRight size={16} aria-hidden="true" className="-mr-1 text-fg-muted" />}
      </span>
    </>
  );
  const rowClass = "flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2.5 text-left";

  return (
    <li>
      {onPress ? (
        <button type="button" onClick={onPress} className={`${rowClass} transition-colors active:bg-pressed`}>
          {body}
        </button>
      ) : (
        <div className={rowClass}>{body}</div>
      )}
    </li>
  );
}
