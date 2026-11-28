"use client";

import { useMemo, useState } from "react";
import { Loader2, Link2, X } from "lucide-react";
import ScreenHeader from "./ScreenHeader";
import DateChip from "./DateChip";
import TransactionRow from "./TransactionRow";
import EmptyState from "./EmptyState";
import CategoryPicker from "./CategoryPicker";
import { useToast } from "../hooks/useToast";
import type { IncomeInput } from "../hooks/useAppData";
import { toLocalDateStr } from "@/lib/dates";
import { formatAUD } from "@/lib/format";
import type { Category, Income, Transaction } from "@/lib/types";

const FIELD = "w-full rounded-xl border border-line-default bg-surface px-4 py-3 text-[16px] text-fg-base focus:outline-none focus:ring-2 focus:ring-focus-ring";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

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
  const [amount, setAmount] = useState("");
  const [source, setSource] = useState("");
  const [linkedCategory, setLinkedCategory] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateStr(new Date()));
  // null = this deposit has no work refund; otherwise the owed expenses it covers.
  const [refundIds, setRefundIds] = useState<Set<string> | null>(null);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [isAdding, setIsAdding] = useState(false);
  const showToast = useToast();

  const owed = useMemo(
    () => transactions.filter((t) => t.reimbursement === "owed").sort((a, b) => a.date.localeCompare(b.date)),
    [transactions],
  );
  const owedTotal = owed.reduce((s, t) => s + t.amount, 0);

  const refundTotal = refundIds ? owed.filter((t) => refundIds.has(t.id)).reduce((s, t) => s + t.amount, 0) : 0;
  const deposit = parseFloat(amount) || 0;
  const incomePart = Math.max(deposit - refundTotal, 0);

  const toggleRefund = () => setRefundIds((ids) => (ids ? null : new Set(owed.map((t) => t.id))));
  const toggleRefundItem = (id: string) =>
    setRefundIds((ids) => {
      const next = new Set(ids);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleSaveIncome = async () => {
    if (!deposit || !source.trim()) {
      showToast("Enter amount and source.", "error");
      return;
    }
    if (refundTotal > deposit) {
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
        : `Logged ${formatAUD(deposit)} from ${source.trim()}`,
    );
    setAmount(""); setSource(""); setLinkedCategory(null); setRefundIds(null);
    setSelectedDate(toLocalDateStr(new Date()));
  };

  return (
    <main>
      <ScreenHeader title="Income" />
      <div className="pt-2 px-6">
        <div className="bg-surface-card p-6 rounded-2xl shadow-sm border border-line-subtle mb-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-xl font-bold text-fg-base">Log income</h2>
            <DateChip value={selectedDate} onChange={setSelectedDate} />
          </div>
          <div className="space-y-4">
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-fg-muted font-medium">$</span>
              <input type="text" inputMode="decimal" aria-label="Amount received" placeholder="0.00" value={amount} onChange={(e) => setAmount(e.target.value)} className={`${FIELD} pl-8`} />
            </div>
            <input type="text" aria-label="Source" placeholder="Source (Salary, Cards)" value={source} onChange={(e) => setSource(e.target.value)} className={FIELD} />

            {linkedCategory ? (
              <div className="flex items-center gap-2 rounded-xl bg-surface-inset py-1 pl-4 pr-1">
                <Link2 size={16} aria-hidden="true" className="shrink-0 text-fg-muted" />
                <span className="min-w-0 flex-1 truncate text-sm text-fg-base">
                  Offsets <span className="font-semibold">{linkedCategory}</span> spending
                </span>
                <button type="button" aria-label="Remove linked category" onClick={() => setLinkedCategory(null)} className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-fg-muted active:bg-pressed">
                  <X size={16} />
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setIsPickerOpen(true)} className="flex min-h-11 w-full items-center gap-2 rounded-xl px-1 text-left text-sm font-medium text-fg-secondary active:bg-pressed">
                <Link2 size={16} aria-hidden="true" className="shrink-0" />
                <span>Selling something? Link it to a category</span>
              </button>
            )}

            {owed.length > 0 && (
              <div className="rounded-xl border border-line-default">
                <label className="flex min-h-12 cursor-pointer items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-fg-base">Includes work refund</span>
                    <span className="block text-xs text-fg-secondary">
                      {formatAUD(owedTotal)} owed {"\u00b7"} {owed.length} {owed.length === 1 ? "item" : "items"}
                    </span>
                  </span>
                  <input type="checkbox" role="switch" checked={refundIds !== null} onChange={toggleRefund} className="h-6 w-6 shrink-0 accent-[var(--action)]" />
                </label>
                {refundIds && (
                  <>
                    <ul className="divide-y divide-line-subtle border-t border-line-subtle">
                      {owed.map((t) => (
                        <li key={t.id}>
                          <label className="flex min-h-11 cursor-pointer items-center gap-3 px-4 py-2">
                            <input type="checkbox" checked={refundIds.has(t.id)} onChange={() => toggleRefundItem(t.id)} className="h-5 w-5 shrink-0 accent-[var(--action)]" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm text-fg-base">{t.category}</span>
                              <span className="block truncate text-xs text-fg-secondary">{shortDate(t.date)}{t.notes ? ` \u00b7 ${t.notes}` : ""}</span>
                            </span>
                            <span className="shrink-0 text-sm font-medium text-fg-base tabular-nums">{formatAUD(t.amount)}</span>
                          </label>
                        </li>
                      ))}
                    </ul>
                    <dl className="space-y-1 border-t border-line-subtle px-4 py-3 text-sm">
                      <div className="flex justify-between text-fg-secondary">
                        <dt>Work refund</dt><dd className="tabular-nums">{formatAUD(refundTotal)}</dd>
                      </div>
                      <div className="flex justify-between font-semibold text-fg-base">
                        <dt>Counts as income</dt><dd className="tabular-nums">{deposit ? formatAUD(incomePart) : "\u2014"}</dd>
                      </div>
                    </dl>
                  </>
                )}
              </div>
            )}

            <button type="button" onClick={handleSaveIncome} disabled={isAdding} aria-busy={isAdding} className="flex min-h-12 w-full items-center justify-center rounded-xl bg-positive py-3.5 font-bold text-on-positive shadow-sm transition-opacity active:opacity-80 disabled:opacity-60">
              {isAdding ? <Loader2 size={20} className="animate-spin" /> : <span>Add Income</span>}
            </button>
          </div>
        </div>
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-fg-muted">Income history</h2>
        <div className="space-y-3">
          {income.length === 0 ? (
            <EmptyState title="No income logged yet" hint="Log a paycheck above to see savings in Insights." />
          ) : income.map((inc) => (
            <TransactionRow
              key={inc.id}
              title={inc.source}
              subtitle={`${new Date(inc.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}${
                inc.refund_amount > 0 ? ` \u00b7 incl. ${formatAUD(inc.refund_amount)} work refund` : ""
              }`}
              badge={inc.category ? `Offsets ${inc.category}` : undefined}
              amount={`+${formatAUD(inc.amount + inc.refund_amount)}`}
              tone="positive"
              onDelete={() => deleteIncome(inc)}
              deleteLabel={`Delete ${inc.source} ${formatAUD(inc.amount + inc.refund_amount)}`}
            />
          ))}
        </div>
      </div>

      <CategoryPicker
        open={isPickerOpen}
        categories={categories}
        onSelect={setLinkedCategory}
        onClose={() => setIsPickerOpen(false)}
      />
    </main>
  );
}
