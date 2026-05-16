create table if not exists public.wallet_deposits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null,
  external_id text not null,
  asset text not null default 'USDT',
  network text null,
  amount numeric not null,
  status text not null default 'PENDING',
  raw jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  confirmed_at timestamptz null
);

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'wallet_deposits_status_chk'
  ) then
    alter table public.wallet_deposits
      add constraint wallet_deposits_status_chk
      check (status in ('PENDING','CONFIRMED','REJECTED'));
  end if;
end $$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'wallet_deposits_unique_provider_external'
  ) then
    alter table public.wallet_deposits
      add constraint wallet_deposits_unique_provider_external
      unique (provider, external_id);
  end if;
end $$;

create index if not exists wallet_deposits_user_created_idx
  on public.wallet_deposits (user_id, created_at desc);

alter table public.wallet_deposits enable row level security;

drop policy if exists wallet_deposits_select_self_or_admin on public.wallet_deposits;
create policy wallet_deposits_select_self_or_admin
on public.wallet_deposits for select
to authenticated
using (
  user_id = auth.uid()
  or exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
);

drop policy if exists wallet_deposits_insert_self on public.wallet_deposits;
create policy wallet_deposits_insert_self
on public.wallet_deposits for insert
to authenticated
with check (
  user_id = auth.uid()
  and status = 'PENDING'
  and provider in ('BINANCE')
);

drop policy if exists wallet_deposits_update_admin on public.wallet_deposits;
create policy wallet_deposits_update_admin
on public.wallet_deposits for update
to authenticated
using (
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
)
with check (
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
);

drop policy if exists wallet_deposits_delete_admin on public.wallet_deposits;
create policy wallet_deposits_delete_admin
on public.wallet_deposits for delete
to authenticated
using (
  exists(select 1 from public.profiles p where p.id = auth.uid() and p.role = 'ADMIN')
);

create or replace function public.confirm_wallet_deposit(
  p_user_id uuid,
  p_provider text,
  p_external_id text
)
returns table (
  credited boolean,
  amount numeric,
  status text
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_amount numeric;
  v_status text;
begin
  update public.wallet_deposits d
    set status = 'CONFIRMED',
        confirmed_at = now()
  where d.user_id = p_user_id
    and d.provider = p_provider
    and d.external_id = p_external_id
    and d.status = 'PENDING'
  returning d.amount into v_amount;

  if v_amount is not null then
    update public.profiles p
      set balance = p.balance + v_amount
    where p.id = p_user_id;

    credited := true;
    amount := v_amount;
    status := 'CONFIRMED';
    return next;
    return;
  end if;

  select d.amount, d.status
  into v_amount, v_status
  from public.wallet_deposits d
  where d.user_id = p_user_id
    and d.provider = p_provider
    and d.external_id = p_external_id
  limit 1;

  credited := false;
  amount := v_amount;
  status := coalesce(v_status, 'NOT_FOUND');
  return next;
end;
$$;

revoke execute on function public.confirm_wallet_deposit(uuid, text, text) from public;
grant execute on function public.confirm_wallet_deposit(uuid, text, text) to service_role;
