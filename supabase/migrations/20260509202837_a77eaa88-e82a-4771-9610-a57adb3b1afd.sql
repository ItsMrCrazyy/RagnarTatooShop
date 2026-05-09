create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner_exists boolean;
  display text;
begin
  display := coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1));

  insert into public.profiles (id, display_name)
  values (new.id, display)
  on conflict (id) do update set display_name = excluded.display_name;

  select exists (
    select 1
    from public.user_roles
    where role = 'owner'
  ) into owner_exists;

  insert into public.user_roles (user_id, role)
  values (new.id, case when owner_exists then 'bodyguard'::public.app_role else 'owner'::public.app_role end)
  on conflict do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

revoke execute on function public.handle_new_user() from public, anon, authenticated;