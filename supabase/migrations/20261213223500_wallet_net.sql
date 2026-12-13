-- Apply only to the audited settlement routine. Preserve its grants, ownership and atomic ledger.
begin;
do $migration$
declare
  f regprocedure := 'public.settle_wallet_payment(uuid,text,text,integer,integer,timestamptz)'::regprocedure;
  src text := pg_get_functiondef(f);
  marker text := 'or p_net<=0 or p_net>p_gross or p.wallet_method<>p_method';
begin
  if (select md5(prosrc) from pg_proc where oid=f) <> '7f5921f4d472da621439b0dc314d4e3e' or strpos(src,marker)=0 then
    raise exception 'Unexpected settlement definition';
  end if;
  -- YooMoney payment-buttons/using-api/forms. Allow up to one kopeck for fee rounding.
  execute replace(src,marker,marker||$fee$
    or abs(p_net - case p_method when 'AC' then p_gross*0.97 else p_gross/1.01 end) > 1
    or p_operation !~ '^[a-zA-Z0-9_-]{1,80}$' or not isfinite(p_paid)$fee$);
end $migration$;
commit;
