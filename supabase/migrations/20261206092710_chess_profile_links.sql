create table public.chess_profile_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  platform text not null check (platform in ('chesscom','lichess')),
  username text not null check (username ~ '^[A-Za-z0-9_-]{1,30}$'),
  updated_at timestamptz not null default now()
);
alter table public.chess_profile_links enable row level security;
revoke all on public.chess_profile_links from public, anon, authenticated;
grant select,insert,update,delete on public.chess_profile_links to authenticated;
create policy own_chess_link on public.chess_profile_links for all to authenticated
 using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
