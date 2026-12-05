begin;
create or replace function chess_private.prepare_login_account()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  current_email text;
  metadata jsonb;
  login text;
  digest text;
begin
  if lower(split_part(new.email, '@', 2)) is distinct from 'account.chess-ascension.invalid' then
    return null;
  end if;
  -- Supabase Auth sets app metadata after inserting the user, in the same transaction.
  select email, raw_app_meta_data into current_email, metadata from auth.users where id = new.id;
  login := metadata ->> 'chess_login';
  digest := metadata ->> 'chess_recovery_hash';
  if login is null or login !~ '^[a-z0-9][a-z0-9_-]{2,23}$'
     or current_email is distinct from login || '@account.chess-ascension.invalid'
     or digest is null or digest !~ '^[0-9a-f]{64}$' then
    raise exception 'Login accounts must be created by the account service';
  end if;
  insert into public.chess_login_recovery(user_id, login, digest) values(new.id, login, digest);
  update auth.users set raw_app_meta_data = metadata - 'chess_recovery_hash' where id = new.id;
  return null;
end $$;
drop trigger chess_prepare_login_account on auth.users;
create constraint trigger chess_prepare_login_account
  after insert on auth.users deferrable initially deferred
  for each row execute function chess_private.prepare_login_account();
commit;
