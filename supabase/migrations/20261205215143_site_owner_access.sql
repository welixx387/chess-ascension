begin;

alter table public.profiles
  drop constraint profiles_role_check,
  add constraint profiles_role_check check (role in ('student', 'admin', 'owner'));

create or replace function public.admin_price(actor uuid, plan_id text, price int, enabled boolean)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (
    select from public.profiles where user_id=actor and role in ('admin','owner')
  ) then raise exception 'admin required'; end if;
  update public.plans set amount_minor=price, active=enabled where slug=plan_id;
  if not found then raise exception 'unknown plan'; end if;
  insert into public.audit_logs(actor,action,target,detail)
    values(actor,'price_update',plan_id,jsonb_build_object('amount_minor',price,'active',enabled));
end $$;

create or replace function public.admin_promo(actor uuid, promo text, off int, enabled boolean)
returns void language plpgsql set search_path = '' as $$
begin
  if not exists (
    select from public.profiles where user_id=actor and role in ('admin','owner')
  ) then raise exception 'admin required'; end if;
  insert into public.promo_codes(code,percent_off,active) values(promo,off,enabled)
    on conflict(code) do update set percent_off=excluded.percent_off, active=excluded.active;
  insert into public.audit_logs(actor,action,target,detail)
    values(actor,'promo_update',promo,jsonb_build_object('percent',off,'active',enabled));
end $$;

create function public.admin_snapshot(actor uuid)
returns jsonb language sql stable set search_path = '' as $$
  select case when exists (
    select from public.profiles where user_id=actor and role in ('admin','owner')
  ) then jsonb_build_object(
    'profiles', coalesce((
      select jsonb_agg(profile order by profile.created_at desc) from (
        select user_id,role,created_at from public.profiles order by created_at desc limit 30
      ) profile
    ), '[]'::jsonb),
    'orders', coalesce((
      select jsonb_agg(payment order by payment.created_at desc) from (
        select id,plan,status,provider_test,amount_minor,created_at
        from public.payments order by created_at desc limit 30
      ) payment
    ), '[]'::jsonb),
    'plans', coalesce((
      select jsonb_agg(plan order by plan.slug) from (
        select slug,amount_minor,active from public.plans
      ) plan
    ), '[]'::jsonb),
    'codes', coalesce((
      select jsonb_agg(promo order by promo.code) from (
        select code,percent_off,active,expires_at from public.promo_codes order by code limit 30
      ) promo
    ), '[]'::jsonb),
    'logs', coalesce((
      select jsonb_agg(log order by log.created_at desc) from (
        select id,action,target,created_at from public.audit_logs order by created_at desc limit 20
      ) log
    ), '[]'::jsonb)
  ) end;
$$;

revoke all on function public.admin_snapshot(uuid) from public, anon, authenticated;
grant execute on function public.admin_snapshot(uuid) to service_role;

commit;
