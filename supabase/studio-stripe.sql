create table if not exists public.studio_stripe_customers (
  user_id uuid primary key references auth.users(id) on delete cascade,
  customer_id text not null unique
);

create table if not exists public.studio_stripe_subscriptions (
  subscription_id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  active boolean not null,
  status text not null,
  event_time bigint not null
);

create index if not exists studio_stripe_active_user_idx
  on public.studio_stripe_subscriptions(user_id) where active;

alter table public.studio_stripe_customers enable row level security;
alter table public.studio_stripe_subscriptions enable row level security;
revoke all on public.studio_stripe_customers, public.studio_stripe_subscriptions from anon, authenticated;
grant select, insert, update, delete on public.studio_stripe_customers, public.studio_stripe_subscriptions to service_role;

create or replace function public.sync_studio_stripe_subscription(
  p_subscription_id text, p_user_id uuid, p_active boolean, p_status text, p_event_time bigint
) returns void language sql set search_path = '' as $$
  insert into public.studio_stripe_subscriptions as current_subscription
    (subscription_id, user_id, active, status, event_time)
  values (p_subscription_id, p_user_id, p_active, p_status, p_event_time)
  on conflict (subscription_id) do update
  set active = excluded.active, status = excluded.status, event_time = excluded.event_time
  where current_subscription.user_id = excluded.user_id
    and current_subscription.status not in ('canceled', 'incomplete_expired')
    and current_subscription.event_time <= excluded.event_time;
$$;

revoke all on function public.sync_studio_stripe_subscription(text, uuid, boolean, text, bigint) from public, anon, authenticated;
grant execute on function public.sync_studio_stripe_subscription(text, uuid, boolean, text, bigint) to service_role;
