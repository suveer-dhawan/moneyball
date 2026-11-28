-- STEP 2 of 2: makes the changes the preview listed.
-- Paste into the Supabase SQL editor, put your Moneyball login email on the
-- marked line, and click Run. All-or-nothing: if anything fails, nothing changes.
-- Only your account is touched.

do $$
declare
  uid uuid := (select id from auth.users where email = 'YOUR_LOGIN_EMAIL');  -- <- your email
begin
  if uid is null then
    raise exception 'No Moneyball account with that email';
  end if;

  -- Work expenses: before November already refunded, November onwards still owed.
  update public.transactions
  set reimbursement = case when date < '2026-11-01' then 'received' else 'owed' end
  where user_id = uid
    and reimbursement is null
    and (notes ilike '%expense%' or notes ilike '%reimburs%');

  -- Cards purchases logged under Shopping.
  insert into public.user_categories (user_id, name)
  values (uid, 'Cards')
  on conflict (user_id, name) do nothing;

  update public.transactions
  set category = 'Cards'
  where user_id = uid
    and category ilike 'shopping%'
    and notes ilike '%card%';

  -- Card sales logged as income.
  update public.income
  set category = 'Cards'
  where user_id = uid
    and category is null
    and source ilike '%card%';
end $$;
