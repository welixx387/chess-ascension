begin;
create function public.admin_price(actor uuid,plan_id text,price int,enabled boolean) returns void language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where user_id=actor and role='admin') then raise exception 'admin required'; end if;
 update public.plans set amount_minor=price,active=enabled where slug=plan_id;
 if not found then raise exception 'unknown plan'; end if;
 insert into public.audit_logs(actor,action,target,detail) values(actor,'price_update',plan_id,jsonb_build_object('amount_minor',price,'active',enabled));
end $$;
create function public.admin_promo(actor uuid,promo text,off int,enabled boolean) returns void language plpgsql set search_path='' as $$
begin
 if not exists(select 1 from public.profiles where user_id=actor and role='admin') then raise exception 'admin required'; end if;
 insert into public.promo_codes(code,percent_off,active) values(promo,off,enabled)
 on conflict(code) do update set percent_off=excluded.percent_off,active=excluded.active;
 insert into public.audit_logs(actor,action,target,detail) values(actor,'promo_update',promo,jsonb_build_object('percent',off,'active',enabled));
end $$;
revoke all on function public.admin_price(uuid,text,int,boolean),public.admin_promo(uuid,text,int,boolean) from public,anon,authenticated;
grant execute on function public.admin_price(uuid,text,int,boolean),public.admin_promo(uuid,text,int,boolean) to service_role;
commit;
