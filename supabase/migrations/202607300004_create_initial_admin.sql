insert into public.staff_profiles (user_id, full_name, role)
values ('d408e319-95b0-4561-9f9a-e230dfce7589', 'Rima Zakiyya Taufani', 'admin')
on conflict (user_id) do update
set full_name = excluded.full_name,
    role = excluded.role;
