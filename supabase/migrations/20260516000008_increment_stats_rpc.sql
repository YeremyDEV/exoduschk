create or replace function public.increment_global_stats(
  p_lives int default 0,
  p_deads int default 0,
  p_unknowns int default 0
) returns void as $$
begin
  update public.global_stats
  set total_checks = total_checks + p_lives + p_deads + p_unknowns,
      live_checks = live_checks + p_lives,
      dead_checks = dead_checks + p_deads,
      updated_at = now()
  where id = 1;
end;
$$ language plpgsql security definer;