grant execute on function public.has_role(uuid, public.app_role) to authenticated;
grant execute on function public.is_manager_or_owner(uuid) to authenticated;

revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
revoke execute on function public.is_manager_or_owner(uuid) from public, anon;