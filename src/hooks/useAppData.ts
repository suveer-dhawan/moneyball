"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import { createClient } from "../lib/supabase";
import { DEFAULT_CATEGORIES } from "../lib/constants";
import { formatAUD } from "../lib/format";
import { useToast, ACTION_TOAST_MS } from "./useToast";
import type { Transaction, Category, Budget, Income, Reimbursement } from "@/lib/types";

const supabase = createClient();

type Dated = { id: string; date: string; created_at: string };
const byName = (a: Category, b: Category) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

const byDateDesc = (a: Dated, b: Dated) =>
  b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at);

const PAGE_SIZE = 1000;

/**
 * Reads every row of a dated table. Supabase caps a single request at 1,000
 * rows by default, so this pages until it gets a short page.
 */
async function fetchAllDated<T>(table: "transactions" | "income", userId: string) {
  const rows: T[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .eq('user_id', userId)
      .order('date', { ascending: false })
      .order('id', { ascending: true })
      .range(from, from + PAGE_SIZE - 1);
    if (error) return { data: null, error };
    rows.push(...(data as T[]));
    if (data.length < PAGE_SIZE) return { data: rows, error: null };
  }
}

export interface TransactionInput {
  amount: number;
  category: string;
  notes: string;
  date: string;
  reimbursement: Reimbursement | null;
}

export interface IncomeInput {
  /** The part that counts as income (the deposit minus any work refund). */
  amount: number;
  source: string;
  date: string;
  refund_amount: number;
  category: string | null;
}

interface PendingDelete {
  table: "transactions" | "income";
  id: string;
  restore: () => void;
  /** Runs against the database just before the row is deleted. */
  beforeCommit?: () => PromiseLike<{ error: unknown }>;
  timer: ReturnType<typeof setTimeout>;
}

interface LinkedChange {
  /** Applies the side effects of the delete to local state. */
  apply: () => void;
  /** Reverts them on undo or failure. */
  revert: () => void;
  beforeCommit: PendingDelete["beforeCommit"];
}

/**
 * Loads and mutates the signed-in user's data.
 * Saves wait for Supabase, then update local state from the returned row (no full refetch).
 * Deletes of transactions/income are optimistic with a 5s undo window.
 */
export function useAppData(userId: string) {
  const showToast = useToast();
  const [categories, setCategories] = useState<Category[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [income, setIncome] = useState<Income[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const pendingDelete = useRef<PendingDelete | null>(null);
  const lastCommit = useRef<Promise<void>>(Promise.resolve());

  const fetchData = useCallback(async () => {
    const [catRes, budRes, incRes, txRes] = await Promise.all([
      supabase.from('user_categories').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
      supabase.from('budgets').select('*').eq('user_id', userId),
      fetchAllDated<Income>('income', userId),
      fetchAllDated<Transaction>('transactions', userId),
    ]);

    if (catRes.error || budRes.error || incRes.error || txRes.error) {
      // Transient read failure - keep what's on screen. Never treat this as
      // "new user with no categories": seeding would duplicate existing ones.
      showToast("Couldn't load your data. Check your connection.", "error");
      setLoading(false);
      return;
    }

    let cats: Category[] = catRes.data;
    if (cats.length === 0) {
      // First load for a new account. The upsert is idempotent, so a
      // concurrent load can't double-seed.
      const seed = DEFAULT_CATEGORIES.map((name) => ({ name, user_id: userId }));
      const seedRes = await supabase
        .from('user_categories')
        .upsert(seed, { onConflict: 'user_id,name', ignoreDuplicates: true });
      const reread = seedRes.error
        ? null
        : await supabase.from('user_categories').select('*').eq('user_id', userId).order('created_at', { ascending: true });
      if (!reread || reread.error) {
        showToast("Couldn't set up default categories.", "error");
      } else {
        cats = reread.data;
      }
    }

    setCategories([...cats].sort(byName));
    setBudgets(budRes.data);
    setIncome(incRes.data);
    setTransactions(txRes.data);
    setLoading(false);
  }, [userId, showToast]);

  const commitDelete = useCallback(async (p: PendingDelete) => {
    const before = p.beforeCommit ? await p.beforeCommit() : { error: null };
    const { error } = before.error ? before : await supabase.from(p.table).delete().eq('id', p.id);
    if (error) {
      p.restore();
      showToast("Couldn't delete - it's been restored.", "error");
      // The pre-delete step may have landed; reload so local state matches.
      if (p.beforeCommit && !before.error) void fetchData();
    }
  }, [showToast, fetchData]);

  const flushPendingDelete = useCallback(() => {
    const p = pendingDelete.current;
    if (!p) return;
    clearTimeout(p.timer);
    pendingDelete.current = null;
    lastCommit.current = commitDelete(p);
  }, [commitDelete]);

  // fetchData only sets state after awaiting Supabase; the rule can't see through the await.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void fetchData(); }, [fetchData]);

  // Going to the background commits any delete still in its undo window;
  // coming back refreshes quietly (after that delete lands).
  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flushPendingDelete();
      else void lastCommit.current.then(fetchData);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      flushPendingDelete();
    };
  }, [fetchData, flushPendingDelete]);

  function deleteWithUndo<T extends Dated>(
    table: PendingDelete["table"],
    row: T,
    setRows: Dispatch<SetStateAction<T[]>>,
    label: string,
    linked?: LinkedChange,
  ) {
    flushPendingDelete();
    setRows((rows) => rows.filter((r) => r.id !== row.id));
    linked?.apply();
    const restore = () => {
      setRows((rows) => (rows.some((r) => r.id === row.id) ? rows : [...rows, row].sort(byDateDesc)));
      linked?.revert();
    };
    const pending: PendingDelete = {
      table,
      id: row.id,
      restore,
      beforeCommit: linked?.beforeCommit,
      timer: setTimeout(() => {
        if (pendingDelete.current !== pending) return;
        pendingDelete.current = null;
        lastCommit.current = commitDelete(pending);
      }, ACTION_TOAST_MS),
    };
    pendingDelete.current = pending;
    showToast(`Deleted ${label}`, "success", {
      label: "Undo",
      onAction: () => {
        if (pendingDelete.current !== pending) return;
        clearTimeout(pending.timer);
        pendingDelete.current = null;
        restore();
      },
    });
  }

  /** Inserts, or updates when `id` is given. Returns false (after showing an error) on failure. */
  const saveTransaction = async (input: TransactionInput, id?: string): Promise<boolean> => {
    // Only a refunded expense keeps its link to the income it arrived with.
    const row = input.reimbursement === "received" ? input : { ...input, reimbursed_by: null };
    const { data, error } = id
      ? await supabase.from('transactions').update(row).eq('id', id).select().single()
      : await supabase.from('transactions').insert({ ...row, user_id: userId }).select().single();
    if (error || !data) {
      showToast(error?.message ?? "Couldn't save.", "error");
      return false;
    }
    const saved = data as Transaction;
    setTransactions((rows) => [...rows.filter((r) => r.id !== saved.id), saved].sort(byDateDesc));
    return true;
  };

  /**
   * Saves an income entry. `refundTxIds` are the work expenses refunded in
   * this deposit; they're marked received and linked to the new entry.
   */
  const saveIncome = async (input: IncomeInput, refundTxIds: string[] = []): Promise<boolean> => {
    const { data, error } = await supabase
      .from('income')
      .insert({ ...input, user_id: userId })
      .select()
      .single();
    if (error || !data) {
      showToast(error?.message ?? "Couldn't save.", "error");
      return false;
    }
    const saved = data as Income;
    setIncome((rows) => [...rows, saved].sort(byDateDesc));

    if (refundTxIds.length > 0) {
      const { data: updated, error: linkError } = await supabase
        .from('transactions')
        .update({ reimbursement: 'received', reimbursed_by: saved.id })
        .in('id', refundTxIds)
        .select();
      if (linkError || !updated) {
        showToast("Income saved, but the work expenses are still marked owed.", "error");
      } else {
        const byId = new Map((updated as Transaction[]).map((t) => [t.id, t]));
        setTransactions((rows) => rows.map((t) => byId.get(t.id) ?? t));
      }
    }
    return true;
  };

  const deleteTransaction = (tx: Transaction) =>
    deleteWithUndo("transactions", tx, setTransactions, `${tx.category} ${formatAUD(tx.amount)}`);

  /** Deleting income that carried a work refund puts those expenses back to owed. */
  const deleteIncome = (inc: Income) => {
    const linkedIds = new Set(transactions.filter((t) => t.reimbursed_by === inc.id).map((t) => t.id));
    const setLinked = (reimbursement: Reimbursement, reimbursed_by: string | null) =>
      setTransactions((rows) => rows.map((t) => (linkedIds.has(t.id) ? { ...t, reimbursement, reimbursed_by } : t)));
    deleteWithUndo(
      "income",
      inc,
      setIncome,
      `${inc.source} ${formatAUD(inc.amount + inc.refund_amount)}`,
      linkedIds.size === 0 ? undefined : {
        apply: () => setLinked("owed", null),
        revert: () => setLinked("received", inc.id),
        beforeCommit: () => supabase
          .from('transactions')
          .update({ reimbursement: 'owed', reimbursed_by: null })
          .eq('reimbursed_by', inc.id),
      },
    );
  };

  const addCategory = async (name: string): Promise<boolean> => {
    const { data, error } = await supabase
      .from('user_categories')
      .insert({ name, user_id: userId })
      .select()
      .single();
    if (error || !data) {
      showToast(error?.code === '23505' ? `"${name}" already exists.` : error?.message ?? "Couldn't add category.", "error");
      return false;
    }
    setCategories((rows) => [...rows, data as Category].sort(byName));
    return true;
  };

  const deleteCategory = async (cat: Category): Promise<void> => {
    const { error } = await supabase.from('user_categories').delete().eq('id', cat.id);
    if (error) {
      showToast(error.message, "error");
      return;
    }
    setCategories((rows) => rows.filter((r) => r.id !== cat.id));
  };

  /** Sets a category's monthly limit; an empty value removes it. Returns false on failure. */
  const setBudget = async (category: string, value: string): Promise<boolean> => {
    if (!value.trim()) {
      const { error } = await supabase.from('budgets').delete().match({ user_id: userId, category });
      if (error) {
        showToast(error.message, "error");
        return false;
      }
      setBudgets((rows) => rows.filter((b) => b.category !== category));
      return true;
    }
    const limit = Number(value);
    if (!Number.isFinite(limit) || limit < 0) {
      showToast("Enter a budget as a number, like 250.", "error");
      return false;
    }
    const { data, error } = await supabase
      .from('budgets')
      .upsert({ user_id: userId, category, limit_amount: limit }, { onConflict: 'user_id, category' })
      .select()
      .single();
    if (error || !data) {
      showToast(error?.message ?? "Couldn't save budget.", "error");
      return false;
    }
    setBudgets((rows) => [...rows.filter((b) => b.category !== category), data as Budget]);
    return true;
  };

  return {
    categories,
    budgets,
    income,
    transactions,
    loading,
    saveTransaction,
    saveIncome,
    deleteTransaction,
    deleteIncome,
    addCategory,
    deleteCategory,
    setBudget,
  };
}

export type AppData = ReturnType<typeof useAppData>;
