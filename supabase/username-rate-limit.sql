-- Apply before deploying the username-account Edge Function.
create schema if not exists private;
create table private.sync_auth_limits (
  bucket text primary key,
  window_start timestamptz not null default now(),
  attempts integer not null
);
revoke all on private.sync_auth_limits from public, anon, authenticated;
alter table private.sync_auth_limits enable row level security;

create function public.sync_username_rate_limit(account_key text, is_registration boolean)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  total integer;
begin
  -- Bound the number of buckets even if a caller sends many different usernames.
  insert into private.sync_auth_limits as limits (bucket, attempts)
  values ('global-' || is_registration, 1)
  on conflict (bucket) do update set
    attempts = case when limits.window_start < now()-interval '1 minute' then 1 else least(121, limits.attempts+1) end,
    window_start = case when limits.window_start < now()-interval '1 minute' then now() else limits.window_start end
  returning attempts into total;
  if total > (case when is_registration then 10 else 120 end) then return false; end if;
  delete from private.sync_auth_limits where window_start < now()-interval '15 minutes';
  insert into private.sync_auth_limits as limits (bucket, attempts)
  values ('name-' || account_key, 1)
  on conflict (bucket) do update set
    attempts = case when limits.window_start < now()-interval '5 minutes' then 1 else least(9, limits.attempts+1) end,
    window_start = case when limits.window_start < now()-interval '5 minutes' then now() else limits.window_start end
  returning attempts into total;
  return total <= 8;
end;
$$;
grant usage on schema private to service_role;
grant select,insert,update,delete on private.sync_auth_limits to service_role;
revoke all on function public.sync_username_rate_limit(text, boolean) from public, anon, authenticated;
grant execute on function public.sync_username_rate_limit(text, boolean) to service_role;

create table private.sync_auth_namespace (
  singleton boolean primary key default true check(singleton),
  secret bytea not null
);
alter table private.sync_auth_namespace enable row level security;
revoke all on private.sync_auth_namespace from public, anon, authenticated;
insert into private.sync_auth_namespace(secret) values (extensions.gen_random_bytes(32));
grant select on private.sync_auth_namespace to service_role;
create function public.sync_username_email(normalized_name text)
returns text language sql stable security invoker set search_path = '' as $$
  select encode(substring(extensions.hmac(convert_to(normalized_name,'UTF8'),secret,'sha256') for 24),'hex')
    || '@accounts.sync.invalid'
  from private.sync_auth_namespace
  where normalized_name ~ '^[a-z0-9_]{3,24}$';
$$;
revoke all on function public.sync_username_email(text) from public, anon, authenticated;
grant execute on function public.sync_username_email(text) to service_role;
