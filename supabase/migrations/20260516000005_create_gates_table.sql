
create table if not exists public.gates (
  id text primary key,
  name text not null,
  status text not null default 'UNKNOWN',
  "group" text not null default 'CHARGE_GATES',
  provider text not null default 'LOCAL',
  updated_at timestamptz not null default now()
);

alter table public.gates enable row level security;

create policy gates_select_all
on public.gates for select
to anon, authenticated
using (true);
