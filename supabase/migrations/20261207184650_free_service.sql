begin;
update payment_private.settings set enabled = false where enabled;
alter table payment_private.settings add constraint manual_sales_closed check (not enabled);
update public.plans set active = false where active;
alter table public.plans add constraint paid_plans_closed check (not active);
revoke execute on function public.start_manual_payment(text, boolean), payment_private.start_order(text, boolean) from public, anon, authenticated;
commit;
