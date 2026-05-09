create schema if not exists private;

create or replace function private.is_manager_or_owner(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.user_roles
    where user_id = _user_id
      and role in ('owner', 'manager', 'admin')
  )
$$;

revoke all on schema private from public;
grant usage on schema private to authenticated;
revoke all on function private.is_manager_or_owner(uuid) from public, anon;
grant execute on function private.is_manager_or_owner(uuid) to authenticated;

alter policy "managers edit schedule" on public.global_schedule
  using (private.is_manager_or_owner(auth.uid()))
  with check (private.is_manager_or_owner(auth.uid()));

alter policy "managers update any profile" on public.profiles
  using (private.is_manager_or_owner(auth.uid()));

alter policy "managers read overrides" on public.schedule_overrides
  using (private.is_manager_or_owner(auth.uid()));

alter policy "managers write overrides" on public.schedule_overrides
  using (private.is_manager_or_owner(auth.uid()))
  with check (private.is_manager_or_owner(auth.uid()));

alter policy "managers manage services" on public.services
  using (private.is_manager_or_owner(auth.uid()))
  with check (private.is_manager_or_owner(auth.uid()));

alter policy "managers read all shifts" on public.shifts
  using (private.is_manager_or_owner(auth.uid()));

alter policy "managers see all roles" on public.user_roles
  using (private.is_manager_or_owner(auth.uid()));

alter policy "managers manage roles" on public.user_roles
  using (private.is_manager_or_owner(auth.uid()))
  with check (private.is_manager_or_owner(auth.uid()));

alter policy "managers read all checks" on public.checks
  using (private.is_manager_or_owner(auth.uid()));

revoke execute on function public.has_role(uuid, public.app_role) from public, anon, authenticated;
revoke execute on function public.is_manager_or_owner(uuid) from public, anon, authenticated;