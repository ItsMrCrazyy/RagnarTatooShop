
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.compute_shift_minutes() from public, anon, authenticated;
revoke execute on function public.has_role(uuid, app_role) from public, anon;
revoke execute on function public.is_manager_or_owner(uuid) from public, anon;
