revoke execute on function public.has_role(uuid, public.app_role) from public, anon, authenticated;
revoke execute on function public.is_manager_or_owner(uuid) from public, anon, authenticated;