export interface Transaction {
  id: string;
  created_at: string;
  amount: number;
  category: string;
  notes: string | null;
  date: string;
  user_id: string;
  /** null = personal spend; "owed" = paid for work, refund pending; "received" = refunded. */
  reimbursement: Reimbursement | null;
  /** The income entry the refund arrived with, when recorded through the app. */
  reimbursed_by: string | null;
}

export type Reimbursement = "owed" | "received";

export interface Category {
  id: string;
  created_at: string;
  name: string;
  user_id: string;
}

export interface Budget {
  id: string;
  created_at: string;
  category: string;
  limit_amount: number;
  user_id: string;
}

export interface Income {
  id: string;
  created_at: string;
  amount: number;
  source: string;
  date: string;
  user_id: string;
  /** Work refund that arrived in the same deposit; not counted as income. Deposit = amount + refund_amount. */
  refund_amount: number;
  /** Spending category this income offsets (e.g. card sales -> "Cards"). */
  category: string | null;
}

export interface AppUser {
  id: string;
  email: string;
}

export type Tab = "add" | "income" | "insights" | "settings";
