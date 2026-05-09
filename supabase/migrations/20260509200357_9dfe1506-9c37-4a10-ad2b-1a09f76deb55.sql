
create or replace function public.compute_shift_minutes()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.clock_out is not null then
    new.minutes := greatest(0, extract(epoch from (new.clock_out - new.clock_in))::int / 60);
  end if;
  return new;
end;
$$;
