begin;
create table public.chess_runtime_settings (
  key text primary key,
  digest text not null check (digest ~ '^[0-9a-f]{64}$')
);
create table public.chess_login_recovery (
  user_id uuid primary key references auth.users(id) on delete cascade deferrable initially deferred,
  login text not null unique check (login ~ '^[a-z0-9][a-z0-9_-]{2,23}$'),
  digest text not null check (digest ~ '^[0-9a-f]{64}$')
);
alter table public.chess_runtime_settings enable row level security;
alter table public.chess_login_recovery enable row level security;
revoke all on public.chess_runtime_settings, public.chess_login_recovery from public, anon, authenticated;
grant select on public.chess_runtime_settings, public.chess_login_recovery to service_role;

create schema chess_private;
revoke all on schema chess_private from public, anon, authenticated;
create function chess_private.prepare_login_account()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  login text := new.raw_app_meta_data ->> 'chess_login';
  digest text := new.raw_app_meta_data ->> 'chess_recovery_hash';
begin
  if lower(split_part(new.email, '@', 2)) is distinct from 'account.chess-ascension.invalid' then
    return new;
  end if;
  if login is null or login !~ '^[a-z0-9][a-z0-9_-]{2,23}$'
     or new.email is distinct from login || '@account.chess-ascension.invalid'
     or digest is null or digest !~ '^[0-9a-f]{64}$' then
    raise exception 'Login accounts must be created by the account service';
  end if;
  insert into public.chess_login_recovery(user_id, login, digest) values(new.id, login, digest);
  new.raw_app_meta_data := new.raw_app_meta_data - 'chess_recovery_hash';
  return new;
end $$;
revoke all on function chess_private.prepare_login_account() from public, anon, authenticated;
create trigger chess_prepare_login_account before insert on auth.users
  for each row execute function chess_private.prepare_login_account();
commit;
