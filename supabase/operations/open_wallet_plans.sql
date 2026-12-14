-- Manual release only. Keep outside automatic migrations.
-- Run after provider clearance, receipt setup, webhook verification and owner authorization.
begin;
set local lock_timeout='3s';
lock table public.plans in access exclusive mode;
do $guard$
declare
  create_order regprocedure := 'public.start_wallet_payment(uuid,text,text,text,int,uuid,text,text)'::regprocedure;
  settle_order regprocedure := 'public.settle_wallet_payment(uuid,text,text,int,int,timestamptz)'::regprocedure;
begin
  if (select count(*) from public.plans) <> 2
     or not exists(select from public.plans where slug='pro' and amount_minor=49900 and not active)
     or not exists(select from public.plans where slug='lifetime' and amount_minor=299000 and not active)
     or not exists(select from payment_private.settings where singleton and not enabled and not manual_release)
     or not exists(select from pg_constraint where conrelid='payment_private.settings'::regclass
                   and conname='manual_sales_closed' and convalidated)
    then raise exception 'Unexpected catalog or manual checkout state'; end if;
  if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=create_order) <> '3e9456ae5a2088aaa315c5f6ce5ed6df'
     or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid=settle_order) <> 'a9ce35acc8ef08b648b922e16c4041dd'
     or exists(select from pg_class where oid in ('public.payments'::regclass,'public.entitlements'::regclass)
               and not relrowsecurity)
     or exists(select from unnest(array['anon','authenticated']) r(role_name)
               where has_function_privilege(role_name,create_order,'execute')
                  or has_function_privilege(role_name,settle_order,'execute'))
     or not has_function_privilege('service_role',create_order,'execute')
     or not has_function_privilege('service_role',settle_order,'execute')
    then raise exception 'Unexpected payment functions or privileges'; end if;
end $guard$;
alter table public.plans drop constraint paid_plans_closed;
update public.plans set active=true where slug in ('pro','lifetime');
commit;
