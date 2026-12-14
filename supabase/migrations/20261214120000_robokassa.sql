begin;
set local lock_timeout='3s';
-- Refuse schema drift. Preserve owners, RLS, RPC signatures, existing grants and the closed-sales constraint.
do $guard$
begin
  if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.start_wallet_payment(uuid,text,text,text,int,uuid,text,text)'::regprocedure) <> 'a11d58f3aac9609e7c72c1da9d890c4a'
  or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.settle_wallet_payment(uuid,text,text,int,int,timestamptz)'::regprocedure) <> '0e661f3c71b388497bd88bf832a2f4cc'
  or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='payment_private.sales(int)'::regprocedure) <> '926f52ada0f32aca52be589a660d035e'
  or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='payment_private.deliver(uuid,text)'::regprocedure) <> 'b1cd6e1dda91c355cf282943768514b6'
  then raise exception 'Unexpected wallet functions'; end if;
end $guard$;
alter table public.payments drop constraint payments_wallet_method_check,
  add constraint payments_wallet_method_check check(wallet_method in ('PC','AC','RK'));
alter table payment_private.wallet_orders add column invoice bigint unique check(invoice>0);
-- ResultURL does not sign the commission. Do not book a guessed payout.
alter table payment_private.wallet_operations alter column net drop not null,
  add constraint wallet_net_source check((method='RK')=(net is null));

create or replace function public.start_wallet_payment(p_actor uuid,p_plan text,p_method text,p_email text,p_price int,
  p_attempt uuid,p_terms text,p_promo text) returns jsonb language plpgsql set search_path='' as $$
declare cost int; discount int; oid uuid; old_order public.payments%rowtype;
begin
  perform 1 from public.profiles where user_id=p_actor and role<>'owner' for update;
  if not found or p_terms is distinct from '2026-12-14' or p_method not in ('PC','AC','RK') or p_method is null
    or exists(select 1 from public.entitlements where user_id=p_actor and plan='lifetime' and revoked_at is null
      and (expires_at is null or expires_at>now())) then return '{}'::jsonb; end if;
  select amount_minor into cost from public.plans where slug=p_plan and active for share;
  if not found or cost is distinct from p_price then return '{}'::jsonb; end if;
  if p_promo is not null then
    select percent_off into discount from public.promo_codes where code=p_promo and active
      and (expires_at is null or expires_at>now()) for share;
    if not found then return '{"reason":"promo"}'::jsonb; end if;
    cost:=greatest(100,round(cost*(100-discount)/100.0)::int);
  end if;
  if cost<100 then return '{}'::jsonb; end if;
  select p.* into old_order from public.payments p join payment_private.wallet_orders w on p.id=w.payment
    where w.actor=p_actor and w.attempt=p_attempt;
  if found then
    if old_order.status<>'pending' or old_order.plan<>p_plan or old_order.amount_minor<>cost
      or old_order.wallet_method<>p_method or old_order.promo_code is distinct from p_promo
      or not exists(select 1 from payment_private.wallet_orders where payment=old_order.id and email=p_email and terms=p_terms)
    then return '{}'::jsonb; end if;
    return jsonb_build_object('id',old_order.id,'amount',cost,
      'invoice',(select invoice::text from payment_private.wallet_orders where payment=old_order.id));
  end if;
  insert into public.payments(user_id,plan,amount_minor,promo_code,provider_test,status,wallet_method)
    values(p_actor,p_plan,cost,p_promo,false,'pending',p_method) returning id into oid;
  -- Use the low 60 bits of the server-generated UUID. The unique constraint fails closed on a collision.
  insert into payment_private.wallet_orders(payment,actor,attempt,email,terms,invoice)
    values(oid,p_actor,p_attempt,p_email,p_terms,case when p_method='RK' then 1+('x'||right(replace(oid::text,'-',''),15))::bit(60)::bigint end);
  return jsonb_build_object('id',oid,'amount',cost,
    'invoice',(select invoice::text from payment_private.wallet_orders where payment=oid));
end $$;

create or replace function public.settle_wallet_payment(p_order uuid,p_operation text,p_method text,p_gross int,p_net int,p_paid timestamptz)
returns text language plpgsql set search_path='' as $$
declare p public.payments%rowtype; mismatch boolean; ref text:='ym:'||p_operation;
begin
  select * into p from public.payments where id=p_order and wallet_method is not null and not provider_test for update;
  if not found or not exists(select 1 from payment_private.wallet_orders where payment=p_order and actor=p.user_id)
    then return 'unrelated'; end if;
  if p_method is null or p_gross is null or p_gross<1 or p_operation is null
    or (p.wallet_method<>p_method and 'RK' in (p_method,p.wallet_method)) then return 'unrelated'; end if;
  if p_method='RK' then
    if p_net is not null or p_paid is not null or not exists(select 1 from payment_private.wallet_orders
      where payment=p_order and invoice::text=p_operation) then return 'unrelated'; end if;
    ref:='rk:'||p_operation;
    p_operation:=ref;
    -- The signed notification has no paid timestamp. Record server confirmation time.
    p_paid:=clock_timestamp();
    if exists(select 1 from payment_private.wallet_operations where operation=ref) then
      if exists(select 1 from payment_private.wallet_operations where operation=ref and payment=p_order and gross=p_gross and not review)
        then return 'duplicate'; end if;
      return 'review';
    end if;
  elsif p_net is null or p_paid is null then return 'unrelated';
  end if;
  perform 1 from public.profiles where user_id=p.user_id for update;
  if not found then raise exception 'account unavailable'; end if;
  mismatch:=p.status<>'pending' or p.provider_id is not null or p.currency<>'RUB' or p.amount_minor<>p_gross
    or (p_method<>'RK' and (p_net<=0 or p_net>p_gross or p.wallet_method<>p_method
    or abs(p_net - case p_method when 'AC' then p_gross*0.97 else p_gross/1.01 end) > 1
    or p_operation !~ '^[a-zA-Z0-9_-]{1,80}$' or not isfinite(p_paid)))
    or p_paid<p.created_at-interval '5 minutes' or p_paid>clock_timestamp()+interval '5 minutes'
    or exists(select 1 from public.entitlements where user_id=p.user_id and plan='lifetime' and revoked_at is null
      and (expires_at is null or expires_at>now()));
  insert into payment_private.wallet_operations(operation,payment,gross,net,method,paid,review)
    values(p_operation,p.id,p_gross,p_net,p_method,p_paid,mismatch) on conflict(operation) do nothing;
  if not found then return 'duplicate'; end if;
  if mismatch then
    insert into public.audit_logs(action,target,detail) values('wallet_review',p.id::text,jsonb_build_object('operation',p_operation));
    return 'review';
  end if;
  update public.payments set provider_id=ref,credited_minor=p_net where id=p.id;
  if not public.update_payment(p.id,ref,p_gross,false,'succeeded') then raise exception 'settlement failed'; end if;
  update public.payments set paid_at=p_paid where id=p.id;
  return 'paid';
end $$;

create or replace function payment_private.sales(p_offset int) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare owner_access boolean:=payment_private.is_owner();
begin
  if not exists(select 1 from public.profiles where user_id=auth.uid() and role in ('admin','owner'))
    then raise exception 'forbidden' using errcode='42501'; end if;
  return jsonb_build_object(
    'stats',(select jsonb_build_object(
      'sales',count(*) filter(where status='succeeded'),
      'pro',count(*) filter(where status='succeeded' and plan='pro'),
      'lifetime',count(*) filter(where status='succeeded' and plan='lifetime'),
      'revenue',coalesce(sum(amount_minor) filter(where status='succeeded'),0),
      'received',case when count(*) filter(where status='succeeded' and wallet_method='RK' and credited_minor is null)=0
        then coalesce(sum(coalesce(credited_minor,amount_minor)) filter(where status='succeeded'),0) end,
      'refunds',coalesce(sum(amount_minor) filter(where status='refunded'),0),
      'receipts',count(*) filter(where status='succeeded' and wallet_method in ('AC','PC') and receipt_url is null),
      'total',count(*)) from public.payments where not provider_test),
    'transactions',coalesce((select jsonb_agg(t) from (
      select p.id,p.plan,p.amount_minor,p.status,p.wallet_method,p.created_at,p.paid_at,p.provider_id,p.credited_minor,
        p.receipt_sent_at,case when owner_access and p.status='succeeded' and p.wallet_method in ('AC','PC') and p.receipt_url is null then w.email end as email
      from public.payments p left join payment_private.wallet_orders w on w.payment=p.id
      where not p.provider_test order by (p.status='succeeded' and p.wallet_method is not null and p.wallet_method in ('AC','PC') and p.receipt_url is null) desc,
        p.created_at desc,p.id limit 25 offset greatest(p_offset,0)) t),'[]'::jsonb),
    'review',coalesce((select jsonb_agg(t) from (
      select operation,payment,gross,paid from payment_private.wallet_operations where review order by paid desc limit 25
    ) t),'[]'::jsonb)
  );
end $$;

create or replace function payment_private.deliver(p_order uuid,p_url text) returns boolean language plpgsql security definer set search_path='' as $$
begin
  if not payment_private.is_owner() then raise exception 'forbidden' using errcode='42501'; end if;
  if p_url is null or length(p_url)>400 or p_url !~ '^https://lknpd[.]nalog[.]ru/api/v1/receipt/[0-9]{12}/[A-Za-z0-9_-]+/print$'
    then return false; end if;
  update public.payments set receipt_url=p_url, receipt_sent_at=now() where id=p_order and not provider_test
    and status='succeeded' and wallet_method in ('AC','PC') and receipt_url is null;
  if not found then return false; end if;
  insert into public.audit_logs(actor,action,target) values(auth.uid(),'npd_receipt_sent',p_order::text);
  return true;
end $$;
-- Refuse a partial or reformatted function installation.
do $guard$
begin
  if (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.start_wallet_payment(uuid,text,text,text,int,uuid,text,text)'::regprocedure) <> '3e9456ae5a2088aaa315c5f6ce5ed6df'
  or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='public.settle_wallet_payment(uuid,text,text,int,int,timestamptz)'::regprocedure) <> 'a9ce35acc8ef08b648b922e16c4041dd'
  or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='payment_private.sales(int)'::regprocedure) <> 'a3413d01b3b7226efd33df1593ddae74'
  or (select md5(replace(prosrc,chr(13),'')) from pg_proc where oid='payment_private.deliver(uuid,text)'::regprocedure) <> '95649baefd731536414f367cbaa632cc'
  then raise exception 'Unexpected wallet functions'; end if;
end $guard$;
commit;
