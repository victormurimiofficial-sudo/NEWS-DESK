alter table private.user_roles enable row level security;

revoke all on function public.handle_new_user() from public, anon, authenticated;
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer
set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', split_part(coalesce(new.email,''),'@',1)))
  on conflict (id) do nothing;

  insert into private.user_roles (user_id, role)
  values (new.id, case when lower(coalesce(new.email,'')) = 'victormurimiofficial@gmail.com' then 'admin' else 'user' end)
  on conflict (user_id) do update set role = excluded.role;

  insert into public.user_settings (user_id) values (new.id)
  on conflict (user_id) do nothing;

  insert into public.watchlists (user_id, name, is_default)
  values (new.id, 'Main', true)
  on conflict (user_id, name) do nothing;

  return new;
end;
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

insert into private.user_roles (user_id, role)
select id, 'admin' from auth.users
where lower(coalesce(email,'')) = 'victormurimiofficial@gmail.com'
on conflict (user_id) do update set role = 'admin';
