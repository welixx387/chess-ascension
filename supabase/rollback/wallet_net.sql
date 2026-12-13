create or replace function public.settle_wallet_payment(p_order uuid,p_operation text,p_method text,p_gross int,p_net int,p_paid timestamptz)
returns text language plpgsql set search_path='' as $$
declare p public.payments%rowtype; mismatch boolean; ref text:='ym:'||p_operation;
begin
  select * into p from public.payments where id=p_order and wallet_method is not null and not provider_test for update;
  if not found or not exists(select 1 from payment_private.wallet_orders where payment=p_order and actor=p.user_id)
    then return 'unrelated'; end if;
  perform 1 from public.profiles where user_id=p.user_id for update;
  if not found then raise exception 'account unavailable'; end if;
  mismatch:=p.status<>'pending' or p.provider_id is not null or p.currency<>'RUB' or p.amount_minor<>p_gross
    or p_net<=0 or p_net>p_gross or p.wallet_method<>p_method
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
