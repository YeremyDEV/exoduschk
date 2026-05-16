create or replace function public.is_admin(p_uid uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce((select p.role = 'ADMIN' from public.profiles p where p.id = p_uid), false);
$$;

create or replace function public.is_staff(p_uid uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce((select p.role in ('ADMIN','MODERATOR') from public.profiles p where p.id = p_uid), false);
$$;

create or replace function public.has_active_subscription(p_uid uuid)
returns boolean
language sql
security definer
set search_path = public
as $$
  select coalesce((select p.subscription_status in ('PREMIUM','LIFETIME') from public.profiles p where p.id = p_uid), false);
$$;

revoke execute on function public.is_admin(uuid) from public;
revoke execute on function public.is_staff(uuid) from public;
revoke execute on function public.has_active_subscription(uuid) from public;
grant execute on function public.is_admin(uuid) to authenticated;
grant execute on function public.is_staff(uuid) to authenticated;
grant execute on function public.has_active_subscription(uuid) to authenticated;

drop policy if exists plans_admin_write on public.plans;
create policy plans_admin_write
on public.plans for all
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists licenses_admin_all on public.licenses;
create policy licenses_admin_all
on public.licenses for all
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists profiles_select_self_or_admin on public.profiles;
create policy profiles_select_self_or_admin
on public.profiles for select
to authenticated
using (id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists profiles_update_self_or_admin on public.profiles;
create policy profiles_update_self_or_admin
on public.profiles for update
to authenticated
using (id = auth.uid() or public.is_admin(auth.uid()))
with check (id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists profiles_delete_admin on public.profiles;
create policy profiles_delete_admin
on public.profiles for delete
to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists support_threads_select on public.support_threads;
create policy support_threads_select
on public.support_threads for select
to authenticated
using (user_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists support_threads_update_admin on public.support_threads;
create policy support_threads_update_admin
on public.support_threads for update
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists support_threads_delete_admin on public.support_threads;
create policy support_threads_delete_admin
on public.support_threads for delete
to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists support_messages_select on public.support_messages;
create policy support_messages_select
on public.support_messages for select
to authenticated
using (
  exists(select 1 from public.support_threads t where t.id = thread_id and t.user_id = auth.uid())
  or public.is_admin(auth.uid())
);

drop policy if exists support_messages_insert_user_or_admin on public.support_messages;
create policy support_messages_insert_user_or_admin
on public.support_messages for insert
to authenticated
with check (
  sender_id = auth.uid()
  and (
    exists(select 1 from public.support_threads t where t.id = thread_id and t.user_id = auth.uid())
    or public.is_admin(auth.uid())
  )
);

drop policy if exists group_messages_insert_active_or_staff on public.group_messages;
create policy group_messages_insert_active_or_staff
on public.group_messages for insert
to authenticated
with check (
  sender_id = auth.uid()
  and (public.has_active_subscription(auth.uid()) or public.is_staff(auth.uid()))
);

drop policy if exists telegram_bots_admin_all on public.telegram_bots;
create policy telegram_bots_admin_all
on public.telegram_bots for all
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists roles_admin_write on public.roles;
create policy roles_admin_write
on public.roles for all
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists invoices_select on public.invoices;
create policy invoices_select
on public.invoices for select
to authenticated
using (user_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists invoices_update_admin on public.invoices;
create policy invoices_update_admin
on public.invoices for update
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists module_logs_select on public.module_logs;
create policy module_logs_select
on public.module_logs for select
to authenticated
using (user_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists module_logs_delete_admin on public.module_logs;
create policy module_logs_delete_admin
on public.module_logs for delete
to authenticated
using (public.is_admin(auth.uid()));

drop policy if exists notifications_admin_write on public.notifications;
create policy notifications_admin_write
on public.notifications for all
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists global_stats_update_admin on public.global_stats;
create policy global_stats_update_admin
on public.global_stats for update
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists wallet_deposits_select_self_or_admin on public.wallet_deposits;
create policy wallet_deposits_select_self_or_admin
on public.wallet_deposits for select
to authenticated
using (user_id = auth.uid() or public.is_admin(auth.uid()));

drop policy if exists wallet_deposits_update_admin on public.wallet_deposits;
create policy wallet_deposits_update_admin
on public.wallet_deposits for update
to authenticated
using (public.is_admin(auth.uid()))
with check (public.is_admin(auth.uid()));

drop policy if exists wallet_deposits_delete_admin on public.wallet_deposits;
create policy wallet_deposits_delete_admin
on public.wallet_deposits for delete
to authenticated
using (public.is_admin(auth.uid()));
