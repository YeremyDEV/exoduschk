create extension if not exists pgcrypto;

create table if not exists public.plans (
  id text primary key,
  name text not null,
  price_usdt numeric not null default 0,
  duration_days int not null default 0,
  features jsonb not null default '[]'::jsonb,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.licenses (
  id text primary key,
  key text not null unique,
  plan_id text not null references public.plans(id) on delete restrict,
  assigned_user_id uuid null references auth.users(id) on delete set null,
  status text not null default 'AVAILABLE',
  expires_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz null
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'licenses_status_chk'
  ) then
    alter table public.licenses
      add constraint licenses_status_chk
      check (status in ('AVAILABLE','ASSIGNED','REVOKED','EXPIRED'));
  end if;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null,
  telegram_id text not null,
  balance numeric not null default 0,
  subscription_status text not null default 'FREE',
  credits int not null default 0,
  avatar_url text null,
  otp_enabled boolean not null default false,
  role text not null default 'USER',
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_subscription_chk'
  ) then
    alter table public.profiles
      add constraint profiles_subscription_chk
      check (subscription_status in ('FREE','PREMIUM','LIFETIME','EXPIRED'));
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'profiles_role_chk'
  ) then
    alter table public.profiles
      add constraint profiles_role_chk
      check (role in ('ADMIN','MODERATOR','USER'));
  end if;
end $$;

create table if not exists public.support_threads (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text not null,
  status text not null default 'OPEN',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'support_threads_status_chk'
  ) then
    alter table public.support_threads
      add constraint support_threads_status_chk
      check (status in ('OPEN','CLOSED'));
  end if;
end $$;

create table if not exists public.support_messages (
  id text primary key,
  thread_id text not null references public.support_threads(id) on delete cascade,
  sender text not null,
  sender_id uuid not null references auth.users(id) on delete cascade,
  message text not null,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'support_messages_sender_chk'
  ) then
    alter table public.support_messages
      add constraint support_messages_sender_chk
      check (sender in ('USER','ADMIN','SYSTEM'));
  end if;
end $$;

create table if not exists public.group_channels (
  id text primary key,
  name text not null,
  description text not null default '',
  write_policy text not null default 'ALL',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'group_channels_write_policy_chk'
  ) then
    alter table public.group_channels
      add constraint group_channels_write_policy_chk
      check (write_policy in ('ALL','ACTIVE_ONLY','MOD_ONLY'));
  end if;
end $$;

create table if not exists public.group_messages (
  id text primary key,
  channel_id text not null references public.group_channels(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  sender_username text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.telegram_bots (
  id text primary key,
  name text not null,
  token text not null,
  default_chat_id text null,
  is_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz null
);

create table if not exists public.roles (
  id text primary key,
  name text not null unique,
  permissions jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz null
);

create table if not exists public.invoices (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  amount_usdt numeric not null default 0,
  status text not null default 'PENDING',
  created_at timestamptz not null default now(),
  paid_at timestamptz null,
  updated_at timestamptz null
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'invoices_status_chk'
  ) then
    alter table public.invoices
      add constraint invoices_status_chk
      check (status in ('PENDING','PAID','CANCELED'));
  end if;
end $$;

create table if not exists public.module_logs (
  id text primary key,
  module text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  level text not null default 'INF',
  message text not null,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'module_logs_level_chk'
  ) then
    alter table public.module_logs
      add constraint module_logs_level_chk
      check (level in ('OK','INF','WRN','ERR'));
  end if;
end $$;

create table if not exists public.notifications (
  id text primary key,
  title text not null,
  message text not null,
  category text not null default 'NEWS',
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'notifications_category_chk'
  ) then
    alter table public.notifications
      add constraint notifications_category_chk
      check (category in ('DROPS','CARDS','GATES','NEWS'));
  end if;
end $$;

create table if not exists public.global_stats (
  id int primary key,
  total_checks int not null default 0,
  live_checks int not null default 0,
  dead_checks int not null default 0,
  updated_at timestamptz not null default now()
);

insert into public.global_stats (id)
values (1)
on conflict (id) do nothing;

alter table public.plans enable row level security;
alter table public.licenses enable row level security;
alter table public.profiles enable row level security;
alter table public.support_threads enable row level security;
alter table public.support_messages enable row level security;
alter table public.group_channels enable row level security;
alter table public.group_messages enable row level security;
alter table public.telegram_bots enable row level security;
alter table public.roles enable row level security;
alter table public.invoices enable row level security;
alter table public.module_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.global_stats enable row level security;

drop policy if exists plans_select_all on public.plans;
create policy plans_select_all
on public.plans for select
to anon, authenticated
using (true);

drop policy if exists plans_admin_write on public.plans;
create policy plans_admin_write
on public.plans for all
to authenticated
using (
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
)
with check (
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
);

drop policy if exists licenses_select_available on public.licenses;
create policy licenses_select_available
on public.licenses for select
to anon, authenticated
using (status = 'AVAILABLE');

drop policy if exists licenses_admin_all on public.licenses;
create policy licenses_admin_all
on public.licenses for all
to authenticated
using (
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
)
with check (
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
);

drop policy if exists licenses_assign_self on public.licenses;
create policy licenses_assign_self
on public.licenses for update
to authenticated
using (status = 'AVAILABLE')
with check (status = 'ASSIGNED' and assigned_user_id = auth.uid());

drop policy if exists profiles_insert_self on public.profiles;
create policy profiles_insert_self
on public.profiles for insert
to authenticated
with check (id = auth.uid());

drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin
on public.profiles for select
to authenticated
using (
  id = auth.uid()
  or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
);

drop policy if exists profiles_update_self_or_admin on public.profiles;
create policy profiles_update_self_or_admin
on public.profiles for update
to authenticated
using (
  id = auth.uid()
  or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
)
with check (
  id = auth.uid()
  or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
);

drop policy if exists profiles_delete_admin on public.profiles;
create policy profiles_delete_admin
on public.profiles for delete
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists support_threads_select on public.support_threads;
create policy support_threads_select
on public.support_threads for select
to authenticated
using (
  user_id = auth.uid()
  or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
);

drop policy if exists support_threads_insert_self on public.support_threads;
create policy support_threads_insert_self
on public.support_threads for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists support_threads_update_admin on public.support_threads;
create policy support_threads_update_admin
on public.support_threads for update
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'))
with check (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists support_threads_delete_admin on public.support_threads;
create policy support_threads_delete_admin
on public.support_threads for delete
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists support_messages_select on public.support_messages;
create policy support_messages_select
on public.support_messages for select
to authenticated
using (
  exists(select 1 from public.support_threads t where t.id = thread_id and (t.user_id = auth.uid()))
  or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
);

drop policy if exists support_messages_insert_user_or_admin on public.support_messages;
create policy support_messages_insert_user_or_admin
on public.support_messages for insert
to authenticated
with check (
  sender_id = auth.uid()
  and (
    exists(select 1 from public.support_threads t where t.id = thread_id and t.user_id = auth.uid())
    or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
  )
);

drop policy if exists group_channels_select on public.group_channels;
create policy group_channels_select
on public.group_channels for select
to authenticated
using (true);

drop policy if exists group_messages_select on public.group_messages;
create policy group_messages_select
on public.group_messages for select
to authenticated
using (true);

drop policy if exists group_messages_insert_active_or_staff on public.group_messages;
create policy group_messages_insert_active_or_staff
on public.group_messages for insert
to authenticated
with check (
  sender_id = auth.uid()
  and (
    exists(select 1 from public.profiles p where p.id = auth.uid() and p.subscription_status in ('PREMIUM','LIFETIME'))
    or exists(select 1 from public.profiles p where p.id = auth.uid() and p.role in ('ADMIN','MODERATOR'))
  )
);

drop policy if exists telegram_bots_admin_all on public.telegram_bots;
create policy telegram_bots_admin_all
on public.telegram_bots for all
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'))
with check (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists roles_select on public.roles;
create policy roles_select
on public.roles for select
to authenticated
using (true);

drop policy if exists roles_admin_write on public.roles;
create policy roles_admin_write
on public.roles for all
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'))
with check (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists invoices_select on public.invoices;
create policy invoices_select
on public.invoices for select
to authenticated
using (
  user_id = auth.uid()
  or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
);

drop policy if exists invoices_insert_self on public.invoices;
create policy invoices_insert_self
on public.invoices for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists invoices_update_admin on public.invoices;
create policy invoices_update_admin
on public.invoices for update
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'))
with check (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists module_logs_select on public.module_logs;
create policy module_logs_select
on public.module_logs for select
to authenticated
using (
  user_id = auth.uid()
  or exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN')
);

drop policy if exists module_logs_insert_self on public.module_logs;
create policy module_logs_insert_self
on public.module_logs for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists module_logs_delete_admin on public.module_logs;
create policy module_logs_delete_admin
on public.module_logs for delete
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists notifications_select on public.notifications;
create policy notifications_select
on public.notifications for select
to authenticated
using (true);

drop policy if exists notifications_admin_write on public.notifications;
create policy notifications_admin_write
on public.notifications for all
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'))
with check (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

drop policy if exists global_stats_select on public.global_stats;
create policy global_stats_select
on public.global_stats for select
to authenticated
using (true);

drop policy if exists global_stats_update_admin on public.global_stats;
create policy global_stats_update_admin
on public.global_stats for update
to authenticated
using (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'))
with check (exists(select 1 from public.profiles p2 where p2.id = auth.uid() and p2.role = 'ADMIN'));

insert into public.plans (id, name, price_usdt, duration_days, features, is_active)
values
  ('plan-free','FREE',0,0,'["Basic access"]'::jsonb,true),
  ('plan-premium','PREMIUM',49,30,'["Priority support","Extended limits"]'::jsonb,true),
  ('plan-lifetime','LIFETIME',299,0,'["Unlimited access","Priority support"]'::jsonb,true)
on conflict (id) do nothing;

insert into public.roles (id, name, permissions)
values
  ('role-admin','ADMIN','["manage_users","manage_plans","manage_licenses","manage_support","manage_bots","manage_roles"]'::jsonb),
  ('role-moderator','MODERATOR','["manage_support","view_users"]'::jsonb),
  ('role-user','USER','["use_tools"]'::jsonb)
on conflict (id) do nothing;

insert into public.group_channels (id, name, description, write_policy)
values
  ('ch-general','General','Chat general para miembros activos.','ACTIVE_ONLY'),
  ('ch-errors','Soporte','Reportes y soporte.','ACTIVE_ONLY'),
  ('ch-live','Live Updates','Solo staff publica.','MOD_ONLY')
on conflict (id) do nothing;

insert into public.notifications (id, title, message, category)
values
  ('ntf_welcome','Welcome','Panel online y listo.','NEWS')
on conflict (id) do nothing;
