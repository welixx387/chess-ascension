begin;
create table public.profiles(
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'student' check(role in ('student','admin')),
  puzzle_rating int not null default 1200 check(puzzle_rating between 300 and 3200),
  created_at timestamptz not null default now()
);
create table public.lesson_progress(
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null check(lesson_id ~ '^[0-9]{2}-[0-9]{2}$'),
  best_score int not null check(best_score between 0 and 100),
  updated_at timestamptz not null default now(),
  completed_at timestamptz,
  primary key(user_id,lesson_id)
);
create table public.test_attempts(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_id text not null,
  total int not null check(total between 1 and 20),
  correct int not null check(correct between 0 and total),
  score int not null check(score between 0 and 100),
  created_at timestamptz not null default now()
);
create table public.puzzle_daily(
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  puzzle_id text not null,
  primary key(user_id,day,puzzle_id)
);
create table public.puzzle_attempts(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  puzzle_id text not null,
  day date not null,
  tags text[] not null,
  solved boolean not null,
  seconds int not null check(seconds between 0 and 3600),
  created_at timestamptz not null default now(),
  unique(user_id,day,puzzle_id)
);
create table public.skill_profiles(
  user_id uuid not null references auth.users(id) on delete cascade,
  motif text not null,
  attempts int not null default 0,
  successes int not null default 0 check(successes between 0 and attempts),
  due_at timestamptz not null default now(),
  primary key(user_id,motif)
);
create table public.diagnostics(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  result jsonb not null,
  created_at timestamptz not null default now()
);
create table public.plans(
  slug text primary key check(slug in ('pro','lifetime')),
  amount_minor int not null check(amount_minor between 1 and 99999999),
  active boolean not null default true
);
insert into public.plans values ('pro',49900,true),('lifetime',299000,true);
create table public.promo_codes(
  code text primary key check(code ~ '^[A-Z0-9_-]{3,30}$'),
  percent_off integer not null check(percent_off between 1 and 95),
  expires_at timestamptz,
  active boolean default true not null
);
create table public.payments(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete restrict,
  plan text not null check(plan in ('pro','lifetime')),
  amount_minor int not null check(amount_minor > 0),
  currency text not null default 'RUB' check(currency = 'RUB'),
  provider_id text unique,
  confirmation_url text,
  promo_code text references public.promo_codes(code),
  provider_test boolean not null,
  status text not null default 'created' check(status in ('created','pending','succeeded','canceled','refunded')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create table public.entitlements(
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  plan text not null check(plan in ('pro','lifetime')),
  payment_id uuid unique references public.payments(id),
  expires_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create table public.refunds(
  provider_id text primary key,
  payment_id uuid not null unique references public.payments(id),
  amount_minor int not null check(amount_minor>0),
  created_at timestamptz not null default now()
);
create table public.audit_logs(
  id bigint generated always as identity primary key,
  actor uuid references auth.users(id) on delete set null,
  action text not null,
  target text,
  detail jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create table public.rate_buckets(
  key_hash text not null,
  bucket bigint not null,
  n int not null check(n>0),
  primary key(key_hash,bucket)
);
create index test_attempts_user_recent on public.test_attempts(user_id,created_at desc);
create index puzzle_attempts_user_recent on public.puzzle_attempts(user_id,created_at desc);
create index diagnostics_user_recent on public.diagnostics(user_id,created_at desc);
create index payments_user_recent on public.payments(user_id,created_at desc);
create index entitlement_lookup on public.entitlements(user_id,plan,expires_at) where revoked_at is null;
create index skill_review on public.skill_profiles(user_id,due_at);
create function public.make_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
  insert into public.profiles(user_id) values(new.id) on conflict do nothing;
  return new;
end $$;
create trigger auth_new_profile after insert on auth.users for each row execute function public.make_profile();
insert into public.profiles(user_id) select id from auth.users on conflict do nothing;
do $$
declare table_name text;
begin
  foreach table_name in array array['profiles','lesson_progress','test_attempts','puzzle_daily','puzzle_attempts','skill_profiles','diagnostics','plans','promo_codes','payments','entitlements','refunds','audit_logs','rate_buckets'] loop
    execute format('alter table public.%I enable row level security',table_name);
    execute format('revoke all on public.%I from anon, authenticated',table_name);
    execute format('grant select,insert,update,delete on public.%I to service_role',table_name);
  end loop;
  foreach table_name in array array['profiles','lesson_progress','test_attempts','puzzle_attempts','skill_profiles','diagnostics','payments','entitlements'] loop
    execute format('grant select on public.%I to authenticated',table_name);
    execute format('create policy own_rows on public.%I for select to authenticated using ((select auth.uid())=user_id)',table_name);
  end loop;
end $$;
grant usage,select on all sequences in schema public to service_role;
create function public.record_lesson(actor uuid, lesson text, points int, total_questions int, correct_count int)
returns void language plpgsql set search_path='' as $$
begin
  if (select count(*) from public.test_attempts where user_id=actor and created_at > now()-interval '1 minute')>=12 then
    raise exception 'rate limit';
  end if;
  insert into public.test_attempts(user_id,lesson_id,total,correct,score) values(actor,lesson,total_questions,correct_count,points);
  insert into public.lesson_progress(user_id,lesson_id,best_score,completed_at) values(actor,lesson,points,case when points>=70 then now() end)
  on conflict(user_id,lesson_id) do update set best_score=greatest(public.lesson_progress.best_score,excluded.best_score),
    completed_at=coalesce(public.lesson_progress.completed_at,excluded.completed_at),updated_at=now();
end $$;
create function public.claim_puzzle(actor uuid, puzzle text, day_limit int) returns boolean language plpgsql set search_path='' as $$
declare today date := (now() at time zone 'Europe/Moscow')::date;
begin
  perform 1 from public.profiles where user_id=actor for update;
  if exists(select 1 from public.puzzle_daily where user_id=actor and day=today and puzzle_id=puzzle) then return true; end if;
  if (select count(*) from public.puzzle_daily where user_id=actor and day=today)>=day_limit then return false; end if;
  insert into public.puzzle_daily(user_id,day,puzzle_id) values(actor,today,puzzle);
  return true;
end $$;
create function public.record_puzzle(actor uuid, puzzle text, puzzle_rating int, motifs text[], success boolean, elapsed int)
returns boolean language plpgsql set search_path='' as $$
declare today date := (now() at time zone 'Europe/Moscow')::date;
declare counted bigint;
declare current_rating int;
declare motif_name text;
begin
  select p.puzzle_rating into current_rating from public.profiles p where p.user_id=actor for update;
  if not exists(select 1 from public.puzzle_daily where user_id=actor and day=today and puzzle_id=puzzle) then return false; end if;
  insert into public.puzzle_attempts(user_id,puzzle_id,day,tags,solved,seconds)
  values(actor,puzzle,today,motifs,success,elapsed) on conflict(user_id,day,puzzle_id) do nothing returning id into counted;
  if counted is null then return false; end if;
  update public.profiles p set puzzle_rating=greatest(300,least(3200,
    current_rating + round(24*((case when success then 1 else 0 end) - 1/(1+power(10.0,($3-current_rating)/400.0))))::int)) where p.user_id=actor;
  foreach motif_name in array motifs loop
    insert into public.skill_profiles(user_id,motif,attempts,successes,due_at)
    values(actor,motif_name,1,case when success then 1 else 0 end,now()+case when success then interval '3 day' else interval '1 day' end)
    on conflict(user_id,motif) do update set attempts=public.skill_profiles.attempts+1,
      successes=public.skill_profiles.successes+excluded.successes,due_at=excluded.due_at;
  end loop;
  return true;
end $$;
create function public.record_diagnostic(actor uuid, report jsonb) returns void language plpgsql set search_path='' as $$
begin
  if (select count(*) from public.diagnostics where user_id=actor and created_at>now()-interval '1 hour')>=8 then
    raise exception 'rate limit';
  end if;
  insert into public.diagnostics(user_id,result) values(actor,report);
end $$;
create function public.consume_rate(client_key text, cap int, window_seconds int) returns boolean
language plpgsql set search_path='' as $$
declare current_bucket bigint:=floor(extract(epoch from now())/window_seconds);
declare counted int;
begin
  insert into public.rate_buckets(key_hash,bucket,n) values(client_key,current_bucket,1)
  on conflict(key_hash,bucket) do update set n=public.rate_buckets.n+1 returning n into counted;
  return counted<=cap;
end $$;
create function public.update_payment(order_id uuid, remote_id text, minor int, mode_test boolean, remote_status text)
returns boolean language plpgsql set search_path='' as $$
declare p public.payments%rowtype;
declare starts timestamptz;
begin
  select * into p from public.payments where id=order_id for update;
  if not found or p.provider_test is distinct from mode_test or p.amount_minor<>minor
    or p.provider_id is distinct from remote_id then return false; end if;
  if p.status in ('refunded','succeeded','canceled') then return true; end if;
  if remote_status='canceled' then
    update public.payments set status='canceled' where id=p.id;
    return true;
  end if;
  if remote_status<>'succeeded' then return remote_status='pending'; end if;
  update public.payments set status='succeeded',paid_at=now() where id=p.id;
  if not mode_test or current_setting('app.checkout_test_access',true)='enabled' then
    perform 1 from public.profiles where user_id=p.user_id for update;
    select greatest(now(),coalesce(max(expires_at),now())) into starts
    from public.entitlements where user_id=p.user_id and plan='pro' and revoked_at is null;
    insert into public.entitlements(user_id,plan,payment_id,expires_at) values(p.user_id,p.plan,p.id,
      case when p.plan='pro' then starts+interval '30 day' else null end) on conflict(payment_id) do nothing;
  end if;
  insert into public.audit_logs(action,target,detail) values('payment_succeeded',p.id::text,jsonb_build_object('test',mode_test));
  return true;
end $$;
create function public.refund_payment(order_id uuid, refund_id text, minor int)
returns boolean language plpgsql set search_path='' as $$
declare p public.payments%rowtype;
begin
  select * into p from public.payments where id=order_id for update;
  if not found or p.amount_minor<>minor or p.status not in ('succeeded','refunded') then return false; end if;
  if p.status='refunded' then return exists(select 1 from public.refunds where provider_id=refund_id and payment_id=p.id); end if;
  insert into public.refunds(provider_id,payment_id,amount_minor) values(refund_id,p.id,minor);
  update public.payments set status='refunded' where id=p.id;
  update public.entitlements set revoked_at=now() where payment_id=p.id;
  insert into public.audit_logs(action,target) values('refund_succeeded',p.id::text);
  return true;
end $$;
revoke all on function public.make_profile() from public,anon,authenticated;
revoke all on function public.record_lesson(uuid,text,int,int,int),public.claim_puzzle(uuid,text,int),
 public.record_puzzle(uuid,text,int,text[],boolean,int),public.record_diagnostic(uuid,jsonb),
 public.consume_rate(text,int,int),public.update_payment(uuid,text,int,boolean,text),public.refund_payment(uuid,text,int)
 from public,anon,authenticated;
grant execute on function public.record_lesson(uuid,text,int,int,int),public.claim_puzzle(uuid,text,int),
 public.record_puzzle(uuid,text,int,text[],boolean,int),public.record_diagnostic(uuid,jsonb),
 public.consume_rate(text,int,int),public.update_payment(uuid,text,int,boolean,text),public.refund_payment(uuid,text,int)
 to service_role;
commit;
