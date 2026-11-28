-- Work reimbursements and category-linked income.
-- Run once in the Supabase SQL editor. Safe to re-run.
-- Existing RLS policies (auth.uid() = user_id) already cover the new columns.

-- Transactions: null = personal spend; 'owed' = paid for work, refund pending;
-- 'received' = refunded. Work expenses never count as personal spending.
alter table public.transactions
  add column if not exists reimbursement text
    check (reimbursement in ('owed', 'received')),
  add column if not exists reimbursed_by uuid
    references public.income(id) on delete set null;

create index if not exists transactions_owed_idx
  on public.transactions (user_id)
  where reimbursement = 'owed';

-- Income: `amount` stays the part that counts as income (e.g. salary).
-- `refund_amount` is the work refund that arrived in the same deposit, so the
-- bank deposit is amount + refund_amount.
-- `category` links income to a spending category (e.g. card sales -> Cards)
-- so Insights can show net spend for things you buy and resell.
alter table public.income
  add column if not exists refund_amount numeric not null default 0
    check (refund_amount >= 0),
  add column if not exists category text;
