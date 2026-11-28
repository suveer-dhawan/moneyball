-- STEP 1 of 2: preview only. Changes nothing.
-- Paste into the Supabase SQL editor, put your Moneyball login email on the
-- next line, and click Run. Lists every row step 2 would change.

with me as (select id from auth.users where email = 'YOUR_LOGIN_EMAIL')

select 'Work expense' as change,
       to_char(t.date, 'YYYY-MM-DD') as day,
       t.category as what,
       t.amount,
       t.notes,
       case when t.date < '2026-11-01' then 'refunded' else 'owed' end as becomes
from public.transactions t
join me on t.user_id = me.id
where t.reimbursement is null
  and (t.notes ilike '%expense%' or t.notes ilike '%reimburs%')

union all

select 'Shopping to Cards', to_char(t.date, 'YYYY-MM-DD'), t.category, t.amount, t.notes, 'Cards'
from public.transactions t
join me on t.user_id = me.id
where t.category ilike 'shopping%'
  and t.notes ilike '%card%'

union all

select 'Card sale', to_char(i.date, 'YYYY-MM-DD'), i.source, i.amount, null, 'linked to Cards'
from public.income i
join me on i.user_id = me.id
where i.category is null
  and i.source ilike '%card%'

order by change, day;
