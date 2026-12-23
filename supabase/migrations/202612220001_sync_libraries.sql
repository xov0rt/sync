-- Run once in a new Supabase project. No client can read another user's library.
begin;
create table public.sync_libraries (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  library jsonb not null check (jsonb_typeof(library) = 'object'
    and octet_length(library::text) <= 2097152)
);
alter table public.sync_libraries enable row level security;
revoke all on public.sync_libraries from public, anon, authenticated;
grant select, insert, update, delete on public.sync_libraries to authenticated;
create policy own_library on public.sync_libraries
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
commit;
