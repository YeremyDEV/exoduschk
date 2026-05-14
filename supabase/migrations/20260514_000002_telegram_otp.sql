alter table public.profiles
  add column if not exists telegram_chat_id text,
  add column if not exists telegram_verified boolean not null default false,
  add column if not exists last_otp_verified_at timestamptz;

create table if not exists public.otp_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists otp_challenges_user_created_idx on public.otp_challenges (user_id, created_at desc);

alter table public.otp_challenges enable row level security;

drop policy if exists otp_challenges_insert_self on public.otp_challenges;
create policy otp_challenges_insert_self
on public.otp_challenges for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists otp_challenges_select_self on public.otp_challenges;
create policy otp_challenges_select_self
on public.otp_challenges for select
to authenticated
using (user_id = auth.uid());

drop policy if exists otp_challenges_update_self on public.otp_challenges;
create policy otp_challenges_update_self
on public.otp_challenges for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());
