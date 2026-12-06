begin;

create schema payment_private;
revoke all on schema payment_private from public, anon, authenticated;
grant usage on schema payment_private to anon, authenticated;

create table payment_private.settings (
  singleton boolean primary key default true check (singleton),
  enabled boolean not null default false,
  phone text check (phone ~ '^\+7[0-9]{10}$'),
  bank text not null default '' check (char_length(bank)<=80),
  seller_name text not null default '' check (char_length(seller_name)<=140),
  seller_inn text not null default '' check (seller_inn='' or seller_inn ~ '^[0-9]{12}$'),
  support_email text not null default '' check (char_length(support_email)<=254)
);
insert into payment_private.settings default values;
alter table payment_private.settings enable row level security;
revoke all on payment_private.settings from public, anon, authenticated;

create table public.manual_payment_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  buyer_login text not null default '',
  plan text not null references public.plans(slug),
  amount_minor integer not null check (amount_minor > 0),
  status text not null default 'created'
    check (status in ('created','pending','changes_requested','approved','canceled')),
  preview boolean not null default false,
  phone text not null check (phone ~ '^\+7[0-9]{10}$'),
  bank text not null,
  support_email text not null default '',
  sender text,
  transferred_at timestamptz,
  note text,
  review_note text,
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  access_until timestamptz,
  transfer_key text
);
create unique index manual_payment_single_open
  on public.manual_payment_requests(user_id, preview)
  where status in ('created','pending','changes_requested');
create unique index manual_payment_unique_transfer
  on public.manual_payment_requests(transfer_key)
  where transfer_key is not null;
create index manual_payment_history
  on public.manual_payment_requests(user_id, created_at desc);
create index manual_payment_queue
  on public.manual_payment_requests(status,submitted_at);

create function payment_private.is_owner() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(
    select 1 from public.profiles
    where user_id = (select auth.uid()) and role = 'owner'
  );
$$;

alter table public.manual_payment_requests enable row level security;
revoke all on public.manual_payment_requests from public, anon, authenticated;
grant select on public.manual_payment_requests to authenticated;
create policy manual_payment_visible on public.manual_payment_requests
  for select to authenticated
  using (user_id=(select auth.uid()) or (select payment_private.is_owner()));

create function payment_private.checkout_info() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'enabled', s.enabled,
    'plans', coalesce((
      select jsonb_agg(jsonb_build_object('slug',slug,'amount_minor',amount_minor,'active',active)
        order by slug) from public.plans
    ), '[]'::jsonb),
    'seller', case when s.enabled then jsonb_build_object(
      'name',s.seller_name,'inn',s.seller_inn,'email',s.support_email,'bank',s.bank
    ) end
  ) from payment_private.settings s where s.singleton;
$$;

create function payment_private.owner_settings() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
  if not payment_private.is_owner() then raise exception 'owner_only' using errcode='42501'; end if;
  return (select to_jsonb(s) from payment_private.settings s where s.singleton);
end $$;

create function payment_private.configure(
  p_bank text, p_seller text, p_inn text, p_email text, p_enabled boolean
) returns void language plpgsql security definer set search_path='' as $$
declare s payment_private.settings%rowtype;
begin
  if not payment_private.is_owner() then raise exception 'owner_only' using errcode='42501'; end if;
  select * into strict s from payment_private.settings where singleton for update;
  p_bank := btrim(coalesce(p_bank,''));
  p_seller := btrim(coalesce(p_seller,''));
  p_inn := btrim(coalesce(p_inn,''));
  p_email := btrim(coalesce(p_email,''));
  if char_length(p_bank)>80 or char_length(p_seller)>140
     or (p_inn<>'' and p_inn !~ '^[0-9]{12}$')
     or char_length(p_email)>254
     or (p_email<>'' and p_email !~ '^[^[:space:]@<>]+@[^[:space:]@<>]+\.[^[:space:]@<>]+$')
     or p_enabled is null then raise exception 'invalid_settings'; end if;
  if p_enabled and (s.phone is null or char_length(p_bank)<2 or char_length(p_seller)<3
     or p_inn='' or p_email='') then raise exception 'incomplete_settings'; end if;
  update payment_private.settings set bank=p_bank,seller_name=p_seller,seller_inn=p_inn,
    support_email=p_email,enabled=p_enabled where singleton;
  insert into public.audit_logs(actor,action,detail)
    values(auth.uid(),'manual_sale_settings',jsonb_build_object('enabled',p_enabled));
end $$;

create function payment_private.start_order(p_plan text, p_preview boolean) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor_id uuid := auth.uid();
declare s payment_private.settings%rowtype;
declare cost int;
declare order_id uuid;
begin
  if actor_id is null or p_preview is null then raise exception 'sign_in_required' using errcode='42501'; end if;
  perform 1 from public.profiles where user_id=actor_id for update;
  if not found then raise exception 'sign_in_required' using errcode='42501'; end if;
  if p_preview and not payment_private.is_owner() then raise exception 'owner_only' using errcode='42501'; end if;
  select id into order_id from public.manual_payment_requests
    where user_id=actor_id and preview=p_preview and status in ('created','pending','changes_requested');
  if found then return order_id; end if;
  select * into strict s from payment_private.settings where singleton;
  if s.phone is null or (not p_preview and not s.enabled) then raise exception 'sales_paused'; end if;
  select amount_minor into cost from public.plans where slug=p_plan and active;
  if not found then raise exception 'plan_unavailable'; end if;
  if not p_preview and exists (
    select 1 from public.entitlements where user_id=actor_id and plan='lifetime' and revoked_at is null
    and (expires_at is null or expires_at>now())
  ) then raise exception 'access_already_active'; end if;
  insert into public.manual_payment_requests (user_id,buyer_login,plan,amount_minor,preview,phone,bank,support_email)
    values(actor_id, left(coalesce(auth.jwt()->'app_metadata'->>'chess_login',''),32),p_plan,cost,p_preview,s.phone,s.bank,s.support_email)
    returning id into order_id;
  return order_id;
end $$;

create function payment_private.submit_order(p_order uuid, p_sender text, p_time timestamptz, p_note text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.manual_payment_requests%rowtype;
begin
  select * into r from public.manual_payment_requests
    where id=p_order and user_id=auth.uid() for update;
  if not found then raise exception 'order_unavailable' using errcode='42501'; end if;
  if r.status='pending' then return; end if;
  if r.status not in ('created','changes_requested') then raise exception 'order_already_closed'; end if;
  p_sender := btrim(coalesce(p_sender,''));
  p_note := btrim(coalesce(p_note,''));
  if char_length(p_sender) not between 2 and 100 or char_length(p_note)>280
     or p_time is null or p_time>now()+interval '10 minutes' then raise exception 'invalid_transfer'; end if;
  update public.manual_payment_requests set sender=p_sender, transferred_at=p_time,
    note=nullif(p_note,''), status='pending', submitted_at=now() where id=r.id;
end $$;

create function payment_private.cancel_order(p_order uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  update public.manual_payment_requests set status='canceled'
    where id=p_order and user_id=auth.uid() and status='created';
  if not found then raise exception 'order_unavailable'; end if;
end $$;

create function payment_private.review_order(p_order uuid, p_action text, p_reference text, p_note text, p_seen_at timestamptz)
returns void language plpgsql security definer set search_path='' as $$
declare r public.manual_payment_requests%rowtype;
declare next_status text;
declare expires timestamptz;
declare normalized text;
declare fingerprint text;
begin
  if not payment_private.is_owner() then raise exception 'owner_only' using errcode='42501'; end if;
  select * into r from public.manual_payment_requests where id=p_order for update;
  if not found then raise exception 'order_unavailable'; end if;
  next_status := case p_action
    when 'approve' then 'approved' when 'details' then 'changes_requested'
    when 'decline' then 'canceled' end;
  if next_status is null then raise exception 'invalid_review'; end if;
  if r.status=next_status then return; end if;
  if r.status<>'pending' or r.submitted_at is distinct from p_seen_at then raise exception 'order_already_reviewed'; end if;
  p_note := btrim(coalesce(p_note,''));
  if char_length(p_note)>280 or (p_action<>'approve' and char_length(p_note)<3)
     then raise exception 'review_note_required'; end if;

  if p_action='approve' and not r.preview then
    normalized := lower(regexp_replace(coalesce(p_reference,''),'[[:space:][:punct:]]','','g'));
    if char_length(normalized) not between 4 and 100 then raise exception 'bank_reference_required'; end if;
    fingerprint := encode(sha256(convert_to(normalized,'UTF8')),'hex');
    -- Serialize grants for a buyer, and reserve the bank operation before crediting access.
    perform 1 from public.profiles where user_id=r.user_id for update;
    update public.manual_payment_requests set transfer_key=fingerprint where id=r.id;
    if r.plan='pro' then
      select greatest(now(),coalesce(max(expires_at),now()))+interval '30 days' into expires
      from public.entitlements where user_id=r.user_id and plan='pro' and revoked_at is null;
    end if;
    insert into public.payments(id,user_id,plan,amount_minor,provider_test,status,paid_at)
      values(r.id,r.user_id,r.plan,r.amount_minor,false,'succeeded',r.transferred_at);
    insert into public.entitlements(user_id,plan,payment_id,expires_at)
      values(r.user_id,r.plan,r.id,expires);
  end if;
  update public.manual_payment_requests set status=next_status,review_note=nullif(p_note,''),
    reviewed_by=auth.uid(),reviewed_at=now(),access_until=expires where id=r.id;
  insert into public.audit_logs(actor,action,target,detail)
    values(auth.uid(),'manual_payment_'||next_status,r.id::text,jsonb_build_object('preview',r.preview));
exception when unique_violation then
  raise exception 'bank_reference_used';
end $$;

create function public.manual_checkout_info() returns jsonb
language sql stable set search_path='' as $$ select payment_private.checkout_info() $$;
create function public.manual_owner_settings() returns jsonb
language sql stable set search_path='' as $$ select payment_private.owner_settings() $$;
create function public.configure_manual_payments(p_bank text,p_seller text,p_inn text,p_email text,p_enabled boolean)
returns void language sql set search_path='' as $$
  select payment_private.configure(p_bank,p_seller,p_inn,p_email,p_enabled)
$$;
create function public.start_manual_payment(p_plan text,p_preview boolean)
returns uuid language sql set search_path='' as $$ select payment_private.start_order(p_plan,p_preview) $$;
create function public.submit_manual_payment(p_order uuid,p_sender text,p_time timestamptz,p_note text)
returns void language sql set search_path='' as $$ select payment_private.submit_order(p_order,p_sender,p_time,p_note) $$;
create function public.cancel_manual_payment(p_order uuid)
returns void language sql set search_path='' as $$ select payment_private.cancel_order(p_order) $$;
create function public.review_manual_payment(p_order uuid,p_action text,p_reference text,p_note text,p_seen_at timestamptz)
returns void language sql set search_path='' as $$
  select payment_private.review_order(p_order,p_action,p_reference,p_note,p_seen_at)
$$;

revoke all on all functions in schema payment_private from public, anon, authenticated;
revoke all on function public.manual_checkout_info(),public.manual_owner_settings(),
  public.configure_manual_payments(text,text,text,text,boolean),public.start_manual_payment(text,boolean),
  public.submit_manual_payment(uuid,text,timestamptz,text),public.cancel_manual_payment(uuid),
  public.review_manual_payment(uuid,text,text,text,timestamptz) from public,anon,authenticated;
grant execute on function public.manual_checkout_info(),payment_private.checkout_info() to anon,authenticated;
grant execute on function
  payment_private.is_owner(),payment_private.owner_settings(),payment_private.configure(text,text,text,text,boolean),
  payment_private.start_order(text,boolean),payment_private.submit_order(uuid,text,timestamptz,text),
  payment_private.cancel_order(uuid),payment_private.review_order(uuid,text,text,text,timestamptz),
  public.manual_owner_settings(),public.configure_manual_payments(text,text,text,text,boolean),
  public.start_manual_payment(text,boolean),public.submit_manual_payment(uuid,text,timestamptz,text),
  public.cancel_manual_payment(uuid),public.review_manual_payment(uuid,text,text,text,timestamptz) to authenticated;

commit;
