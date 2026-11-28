"use client";

import { useMemo, useState } from "react";
import { Loader2, Link2, X, Tag, ChevronRight } from "lucide-react";
import ScreenHeader from "./ScreenHeader";
import DateChip from "./DateChip";
import TransactionRow from "./TransactionRow";
import EmptyState from "./EmptyState";
import CategoryPicker from "./CategoryPicker";
import ListGroup from "./ListGroup";
import SectionHeader from "./SectionHeader";
import Sheet from "./Sheet";
import Keypad, { AmountDisplay, useAmountEntry } from "./Keypad";
import { useToast } from "../hooks/useToast";
import type { IncomeInput } from "../hooks/useAppData";
import { toLocalDateStr } from "@/lib/dates";
import { formatAUD } from "@/lib/format";
import type { Category, Income, Transaction } from "@/lib/types";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const longDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

const deposit = (inc: Income) => inc.amount + inc.refund_amount;

export default function IncomeScreen({
  income,
  transactions,
  categories,
  saveIncome,
  deleteIncome,
}: {
  income: Income[];
  transactions: Transaction[];
  categories: Category[];
  saveIncome: (input: IncomeInput, refundTxIds?: string[]) => Promise<boolean>;
  deleteIncome: (inc: Income) => void;
}) {
  const { amount, press, backspace, reset, value: received } = useAmountEntry();
  const [source, setSource] = useState("");
  const [linkedCategory, setLinkedCategory] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateStr(new Date()));
  // null = this deposit has no work refund; otherwise the owed expenses it covers.
  const [refundIds, setRefundIds] = useState<Set<string> | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  // Kept after closing so the sheet's content survives its exit animation.
  const [detail, setDetail] = useState<Income | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const showToast = useToast();

  // Most-used recent sources, with the category each was last linked to.
  const quickSources = useMemo(() => {
    const seen = new Map<string, string | null>();
    for (const inc of income) {
      if (!seen.has(inc.source)) seen.set(inc.source, inc.category);
      if (seen.size === 4) break;
    }
    return [...seen.entries()].map(([name, category]) => ({ name, category }));
  }, [income]);

  const owed = useMemo(
    () => transactions.filter((t) => t.reimbursement === "owed").sort((a, b) => a.date.localeCompare(b.date)),
    [transactions],
  );
  const owedTotal = owed.reduce((s, t) => s + t.amount, 0);

  const refundTotal = refundIds ? owed.filter((t) => refundIds.has(t.id)).reduce((s, t) => s + t.amount, 0) : 0;
  const incomePart = Math.max(received - refundTotal, 0);

  const toggleRefund = () => setRefundIds((ids) => (ids ? null : new Set(owed.map((t) => t.id))));
  const toggleRefundItem = (id: string) =>
    setRefundIds((ids) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const pickSource = (name: string, category: string | null) => {
    setSource(name);
    setLinkedCategory(category);
  };

  const handleSaveIncome = async () => {
    if (isAdding) return;
    if (!received || !source.trim()) {
      showToast("Enter an amount and a source.", "error");
      return;
    }
    if (refundTotal > received) {
      showToast(`The refund (${formatAUD(refundTotal)}) is more than the amount received.`, "error");
      return;
    }
    const refundTxIds = refundIds ? owed.filter((t) => refundIds.has(t.id)).map((t) => t.id) : [];
    setIsAdding(true);
    const ok = await saveIncome(
      {
        amount: incomePart,
        refund_amount: refundTotal,
        source: source.trim(),
        category: linkedCategory,
        date: new Date(selectedDate + "T12:00:00").toISOString(),
      },
      refundTxIds,
    );
    setIsAdding(false);
    if (!ok) return;
    showToast(
      refundTotal > 0
        ? `Logged ${formatAUD(incomePart)} income + ${formatAUD(refundTotal)} work refund`
        : `Logged ${formatAUD(received)} from ${source.trim()}`,
    );
    reset(); setSource(""); setLinkedCategory(null); setRefundIds(null);
    setSelectedDate(toLocalDateStr(new Date()));
  };

  const openDetail = (inc: Income) => {
    setDetail(inc);
    setDetailOpen(true);
  };

  const handleDelete = () => {
    if (!detail) return;
    setDetailOpen(false);
    deleteIncome(detail);
  };

  const chip = "flex min-h-10 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium transition-colors";
  const linkedRefunds = detail ? transactions.filter((t) => t.reimbursed_by === detail.id) : [];

  return (
    <main>
      <ScreenHeader title="Add income" />

      <div className="px-4">
        <div className="pb-5 pt-4">
          <AmountDisplay amount={amount} tone="positive" />
          <p className="mt-3 h-6 text-center text-[15px] text-fg-secondary">
            {refundTotal > 0 && received > 0
              ? <>{formatAUD(incomePart)} income {"·"} {formatAUD(refundTotal)} refund</>
              : "Enter the amount that landed in your account"}
          </p>
        </div>

        <div className="flex gap-2">
          <DateChip value={selectedDate} onChange={setSelectedDate} />
          <label className={`${chip} min-w-0 flex-1 bg-surface-card text-fg-secondary focus-within:ring-2 focus-within:ring-focus-ring`}>
            <Tag size={16} aria-hidden="true" className="shrink-0" />
            <input type="text" aria-label="Source" placeholder="Source" value={source} onChange={(e) => setSource(e.target.value)} className="w-full min-w-0 bg-transparent text-[16px] text-fg-base outline-none placeholder:text-fg-muted" />
          </label>
        </div>

        <div className="flex min-h-[64px] items-center gap-2 overflow-x-auto py-3">
          {quickSources.length === 0 ? (
            <span className="text-sm text-fg-muted">Sources you use will appear here</span>
          ) : quickSources.map((q) => (
            <button
              key={q.name}
              type="button"
              aria-pressed={source === q.name}
              onClick={() => pickSource(q.name, q.category)}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl px-3.5 text-[15px] font-medium transition-colors ${
                source === q.name ? "bg-action text-fg-on-action" : "bg-surface-card text-fg-base active:bg-pressed"
              }`}
            >
              {q.name}
            </button>
          ))}
        </div>

        <Keypad onKey={press} onBackspace={backspace} />

        <ListGroup className="mt-4">
          <li>
            {linkedCategory ? (
              <div className="flex min-h-12 items-center gap-3 pl-4 pr-1">
                <Link2 size={18} aria-hidden="true" className="shrink-0 text-fg-muted" />
                <span className="min-w-0 flex-1 truncate text-[15px] text-fg-base">
                  Offsets <span className="font-medium">{linkedCategory}</span> spending
                </span>
                <button type="button" aria-label="Remove linked category" onClick={() => setLinkedCategory(null)} className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-fg-muted active:bg-pressed">
                  <X size={18} />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setIsPickerOpen(true)} className="flex min-h-12 w-full items-center gap-3 px-4 text-left transition-colors active:bg-pressed">
                <Link2 size={18} aria-hidden="true" className="shrink-0 text-fg-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] text-fg-base">Link to a category</span>
                  <span className="block text-xs text-fg-secondary">For sales, e.g. Cards, so Insights shows your net</span>
                </span>
                <ChevronRight size={16} aria-hidden="true" className="shrink-0 text-fg-muted" />
              </button>
            )}
          </li>

          {owed.length > 0 && (
            <li>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] text-fg-base">Includes work refund</span>
                  <span className="block text-xs text-fg-secondary">
                    {formatAUD(owedTotal)} owed {"·"} {owed.length} {owed.length === 1 ? "item" : "items"}
                  </span>
                </span>
                <input type="checkbox" role="switch" checked={refundIds !== null} onChange={toggleRefund} className="toggle shrink-0" />
              </label>
              {refundIds && (
                <ul className="border-t border-line-subtle bg-surface-inset/40">
                  {owed.map((t) => (
                    <li key={t.id}>
                      <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-2">
                        <input type="checkbox" checked={refundIds.has(t.id)} onChange={() => toggleRefundItem(t.id)} className="h-5 w-5 shrink-0 accent-[var(--action)]" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[15px] text-fg-base">{t.category}</span>
                          <span className="block truncate text-xs text-fg-secondary">{shortDate(t.date)}{t.notes ? ` · ${t.notes}` : ""}</span>
                        </span>
                        <span className="shrink-0 text-[15px] tabular-nums text-fg-base">{formatAUD(t.amount)}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )}
        </ListGroup>

        <button
          type="button"
          onClick={handleSaveIncome}
          disabled={isAdding}
          aria-busy={isAdding}
          className="mt-4 flex min-h-[52px] w-full items-center justify-center rounded-xl bg-action text-[17px] font-semibold text-fg-on-action transition-opacity active:opacity-80 disabled:opacity-60"
        >
          {isAdding ? <Loader2 size={22} className="animate-spin" /> : "Save"}
        </button>

        <section className="pt-6">
          <SectionHeader title="History" />
          {income.length === 0 ? (
            <EmptyState title="No income logged yet" hint="Log a paycheck above to see savings in Insights." />
          ) : (
            <ListGroup>
              {income.map((inc) => (
                <TransactionRow
                  key={inc.id}
                  title={inc.source}
                  subtitle={`${shortDate(inc.date)}${inc.refund_amount > 0 ? ` · incl. ${formatAUD(inc.refund_amount)} refund` : ""}`}
                  badge={inc.category ? inc.category : undefined}
                  amount={`+${formatAUD(deposit(inc))}`}
                  tone="positive"
                  onPress={() => openDetail(inc)}
                />
              ))}
            </ListGroup>
          )}
        </section>
      </div>

      <CategoryPicker
        open={isPickerOpen}
        categories={categories}
        onSelect={setLinkedCategory}
        onClose={() => setIsPickerOpen(false)}
      />

      <Sheet
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        title={detail?.source ?? ""}
        description={detail ? longDate(detail.date) : undefined}
        trailing={detail && <span className="pt-0.5 text-[17px] font-semibold text-positive-fg tabular-nums">+{formatAUD(deposit(detail))}</span>}
      >
        {detail && (
          <div className="overflow-y-auto overscroll-contain px-4 pb-6">
            <ListGroup>
              <li className="flex min-h-12 items-center justify-between px-4 text-[15px]">
                <span className="text-fg-secondary">Counts as income</span>
                <span className="tabular-nums text-fg-base">{formatAUD(detail.amount)}</span>
              </li>
              {detail.refund_amount > 0 && (
                <li className="flex min-h-12 items-center justify-between px-4 text-[15px]">
                  <span className="text-fg-secondary">Work refund</span>
                  <span className="tabular-nums text-fg-base">{formatAUD(detail.refund_amount)}</span>
                </li>
              )}
              {detail.category && (
                <li className="flex min-h-12 items-center justify-between px-4 text-[15px]">
                  <span className="text-fg-secondary">Offsets</span>
                  <span className="text-fg-base">{detail.category}</span>
                </li>
              )}
            </ListGroup>
            {linkedRefunds.length > 0 && (
              <p className="px-1 pt-2 text-xs text-fg-muted">
                Deleting this puts {linkedRefunds.length} work {linkedRefunds.length === 1 ? "expense" : "expenses"} back to owed.
              </p>
            )}
            <button type="button" onClick={handleDelete} className="mt-4 min-h-[52px] w-full rounded-xl bg-surface-card text-[17px] font-medium text-destructive-fg transition-colors active:bg-pressed">
              Delete income
            </button>
          </div>
        )}
      </Sheet>
    </main>
  );
}
