alter table public.otp_challenges
  alter column user_id drop not null;

alter table public.otp_challenges
  add column if not exists telegram_id text;

create index if not exists otp_challenges_telegram_created_idx
  on public.otp_challenges (telegram_id, created_at desc);
