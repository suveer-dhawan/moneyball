"use client";

import { Fragment, useState, useMemo } from "react";
import { PenLine, Loader2, Ellipsis, BriefcaseBusiness } from "lucide-react";
import ScreenHeader from "./ScreenHeader";
import CategoryPicker from "./CategoryPicker";
import DateChip from "./DateChip";
import TransactionRow from "./TransactionRow";
import EmptyState from "./EmptyState";
import Sheet from "./Sheet";
import ListGroup from "./ListGroup";
import SectionHeader from "./SectionHeader";
import Keypad, { AmountDisplay, useAmountEntry } from "./Keypad";
import { useToast } from "../hooks/useToast";
import type { TransactionInput } from "../hooks/useAppData";
import { getCategorySubLabel } from "@/lib/categoryGroups";
import { toLocalDateStr } from "@/lib/dates";
import { formatAUD } from "@/lib/format";
import { isPersonal } from "@/lib/insights";
import type { Category, Transaction } from "@/lib/types";

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });

const workBadge = (tx: Transaction) =>
  tx.reimbursement === "owed" ? "Work - owed" : tx.reimbursement === "received" ? "Work - refunded" : undefined;

export default function EntryScreen({
  categories,
  loading,
  transactions,
  saveTransaction,
  deleteTransaction,
  pinnedNames,
}: {
  categories: Category[];
  loading: boolean;
  transactions: Transaction[];
  saveTransaction: (input: TransactionInput, id?: string) => Promise<boolean>;
  deleteTransaction: (tx: Transaction) => void;
  pinnedNames: string[];
}) {
  const { amount, setAmount, press, backspace, reset, value } = useAmountEntry();
  const [category, setCategory] = useState("");
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateStr(new Date()));
  const [note, setNote] = useState("");
  // Paid for work, to be refunded: kept out of personal spending.
  const [isWork, setIsWork] = useState(false);
  const [saving, setSaving] = useState(false);
  const showToast = useToast();
  const [isMonthOpen, setIsMonthOpen] = useState(false);
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const pinnedCategories = useMemo(
    () => pinnedNames.map((name) => categories.find((c) => c.name === name)).filter(Boolean) as Category[],
    [pinnedNames, categories]
  );
  // A chosen category that isn't pinned takes over the trailing "more" segment.
  const otherSelected = category !== "" && !pinnedCategories.some((c) => c.name === category);
  const segments: ({ kind: "pinned"; name: string } | { kind: "more" })[] = [
    ...pinnedCategories.map((c) => ({ kind: "pinned" as const, name: c.name })),
    { kind: "more" as const },
  ];

  // Most recently logged first, so a backdated entry still shows up right after saving.
  const recentTx = useMemo(
    () => [...transactions].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 5),
    [transactions]
  );

  const allMonthTx = useMemo(() => {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return transactions.filter(tx => new Date(tx.date) >= firstDay);
  }, [transactions]);
  const monthTotal = allMonthTx.filter(isPersonal).reduce((sum, tx) => sum + tx.amount, 0);

  const resetForm = () => {
    setEditingTransaction(null);
    reset();
    setCategory("");
    setNote("");
    setIsWork(false);
    setSelectedDate(toLocalDateStr(new Date()));
  };

  const startEditing = (tx: Transaction) => {
    setEditingTransaction(tx);
    setAmount(tx.amount.toString());
    setCategory(tx.category);
    setNote(tx.notes ?? "");
    setIsWork(tx.reimbursement !== null);
    setSelectedDate(toLocalDateStr(new Date(tx.date)));
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSave = async () => {
    if (saving) return;
    if (!value || !category) {
      showToast("Enter an amount and select a category.", "error");
      return;
    }
    setSaving(true);
    // Editing a refunded expense keeps it refunded; anything newly marked is owed.
    const reimbursement = !isWork ? null : editingTransaction?.reimbursement === "received" ? "received" : "owed";
    const ok = await saveTransaction(
      { amount: value, category, notes: note, date: new Date(selectedDate + "T12:00:00").toISOString(), reimbursement },
      editingTransaction?.id,
    );
    setSaving(false);
    if (!ok) return;
    showToast(`${editingTransaction ? "Updated" : "Saved"} ${formatAUD(value)} \u00b7 ${category}${isWork ? " \u00b7 Work" : ""}`);
    resetForm();
  };

  const handleDeleteEditing = () => {
    if (!editingTransaction) return;
    const tx = editingTransaction;
    resetForm();
    deleteTransaction(tx);
  };

  const renderRow = (tx: Transaction, onPress: () => void) => (
    <TransactionRow
      key={tx.id}
      title={tx.category}
      subtitle={`${shortDate(tx.date)}${tx.notes ? ` \u00b7 ${tx.notes}` : ""}`}
      amount={formatAUD(tx.amount)}
      badge={workBadge(tx)}
      onPress={onPress}
    />
  );

  return (
    <main>
      <ScreenHeader title={editingTransaction ? "Edit expense" : "Add expense"} />

      <div className="px-4">
        <div className="pb-5 pt-4">
          <AmountDisplay amount={amount} />
        </div>

        {/* Optional details: quiet, so the category bar stays the primary choice. */}
        <div className="flex items-center justify-center gap-1 text-[15px] font-medium text-fg-secondary">
          <DateChip value={selectedDate} onChange={setSelectedDate} quiet />
          <span aria-hidden="true" className="text-fg-muted">&middot;</span>
          <label className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-full px-2.5 focus-within:ring-2 focus-within:ring-focus-ring">
            <PenLine size={16} aria-hidden="true" className="shrink-0" />
            <input
              type="text"
              aria-label="Note"
              placeholder="Add note"
              value={note}
              size={Math.min(Math.max(note.length, 8), 14)}
              onChange={(e) => setNote(e.target.value)}
              className="min-w-0 truncate bg-transparent text-[16px] text-fg-base outline-none placeholder:text-fg-secondary"
            />
          </label>
          <span aria-hidden="true" className="text-fg-muted">&middot;</span>
          <button
            type="button"
            aria-pressed={isWork}
            aria-label="Work expense, to be refunded"
            onClick={() => setIsWork((v) => !v)}
            className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-2.5 transition-colors ${isWork ? "bg-action text-fg-on-action" : "active:bg-pressed"}`}
          >
            <BriefcaseBusiness size={16} aria-hidden="true" />
            <span>Work</span>
          </button>
        </div>

        {/* Category segmented control: one fixed-height bar, never wraps. */}
        <div className="py-4">
          {loading ? (
            <div className="flex h-12 items-center justify-center rounded-xl bg-surface-card">
              <Loader2 className="animate-spin text-fg-muted" />
            </div>
          ) : (
            <div role="group" aria-label="Category" className="flex h-12 items-stretch rounded-xl bg-surface-card p-1">
              {segments.map((seg, i) => {
                const selected = seg.kind === "pinned" ? category === seg.name : otherSelected;
                const prev = segments[i - 1];
                const prevSelected = prev && (prev.kind === "pinned" ? category === prev.name : otherSelected);
                return (
                  <Fragment key={seg.kind === "pinned" ? seg.name : "more"}>
                    {i > 0 && (
                      <span aria-hidden="true" className={`my-2 w-px shrink-0 bg-line-subtle ${selected || prevSelected ? "invisible" : ""}`} />
                    )}
                    <button
                      type="button"
                      aria-pressed={selected}
                      aria-label={seg.kind === "more" ? (otherSelected ? `${getCategorySubLabel(category)}, all categories` : "All categories") : undefined}
                      onClick={() => (seg.kind === "pinned" ? setCategory(seg.name) : setIsPickerOpen(true))}
                      className={`flex min-w-0 items-center justify-center rounded-lg px-2 text-[14px] font-medium transition-colors ${
                        seg.kind === "more" && !otherSelected ? "w-11 shrink-0" : "flex-[1_1_auto]"
                      } ${selected ? "bg-action text-fg-on-action" : "text-fg-base active:bg-pressed"}`}
                    >
                      {seg.kind === "more" && !otherSelected ? (
                        <Ellipsis size={18} aria-hidden="true" className="text-fg-secondary" />
                      ) : (
                        <span className="truncate">{getCategorySubLabel(seg.kind === "pinned" ? seg.name : category)}</span>
                      )}
                    </button>
                  </Fragment>
                );
              })}
            </div>
          )}
        </div>

        <Keypad onKey={press} onBackspace={backspace} />

        <div className="flex gap-2 pb-2 pt-4">
          {editingTransaction && (
            <button type="button" onClick={resetForm} className="min-h-[52px] flex-1 rounded-xl bg-surface-card text-[17px] font-semibold text-fg-base transition-colors active:bg-pressed">
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="flex min-h-[52px] flex-[2] items-center justify-center rounded-xl bg-action text-[17px] font-semibold text-fg-on-action transition-opacity active:opacity-80 disabled:opacity-60"
          >
            {saving ? <Loader2 size={22} className="animate-spin" /> : editingTransaction ? "Update" : "Save"}
          </button>
        </div>
        {editingTransaction && (
          <button type="button" onClick={handleDeleteEditing} className="min-h-11 w-full rounded-xl text-[15px] font-medium text-destructive-fg transition-colors active:bg-pressed">
            Delete expense
          </button>
        )}

        <section className="pt-6">
          <SectionHeader
            title="Recent"
            trailing={recentTx.length > 0 && (
              <button type="button" onClick={() => setIsMonthOpen(true)} className="-my-2 min-h-11 px-1 text-[15px] font-medium text-fg-secondary">
                This month
              </button>
            )}
          />
          {recentTx.length === 0
            ? <EmptyState title="No expenses yet" />
            : <ListGroup>{recentTx.map((tx) => renderRow(tx, () => startEditing(tx)))}</ListGroup>}
        </section>
      </div>

      <CategoryPicker
        open={isPickerOpen}
        categories={categories}
        onSelect={setCategory}
        onClose={() => setIsPickerOpen(false)}
      />

      <Sheet
        open={isMonthOpen}
        onClose={() => setIsMonthOpen(false)}
        title="This month"
        trailing={<span className="pt-0.5 text-[17px] font-semibold text-fg-base tabular-nums">{formatAUD(monthTotal)}</span>}
        className="h-[85dvh]"
      >
        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6">
          {allMonthTx.length === 0
            ? <EmptyState title="Nothing logged this month" />
            : <ListGroup>{allMonthTx.map((tx) => renderRow(tx, () => { setIsMonthOpen(false); startEditing(tx); }))}</ListGroup>}
        </div>
      </Sheet>
    </main>
  );
}
