create table if not exists public.sync_soundcloud_connections (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_token text not null,
  refresh_token text not null,
  expires_at timestamptz not null,
  username text not null,
  profile_url text not null,
  revision uuid not null default gen_random_uuid(),
  refresh_lock_until timestamptz
);
alter table public.sync_soundcloud_connections enable row level security;
revoke all on public.sync_soundcloud_connections from public, anon, authenticated;
grant select,insert,update,delete on public.sync_soundcloud_connections to service_role;
