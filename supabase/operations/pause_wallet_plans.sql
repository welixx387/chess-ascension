-- Pause new checkouts. Preserve previous orders, webhook processing and granted access.
begin;
set local lock_timeout='3s';
lock table public.plans in access exclusive mode;
update public.plans set active=false where active;
alter table public.plans drop constraint if exists paid_plans_closed;
alter table public.plans add constraint paid_plans_closed check (not active);
commit;
