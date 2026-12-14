-- PT Haje Sekula Utamaindo: fondasi persetujuan akun.
-- Jalankan di Supabase SQL Editor. Tidak menghapus tabel/data payroll yang ada.

create table if not exists public.account_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text not null,
  requested_role text not null default 'employee'
    check (requested_role = 'employee'),
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null
);

alter table public.account_requests enable row level security;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'account_requests'
      and policyname = 'Users read own account request'
  ) then
    create policy "Users read own account request"
      on public.account_requests for select to authenticated
      using (user_id = auth.uid());
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'account_requests'
      and policyname = 'Admins manage account requests'
  ) then
    create policy "Admins manage account requests"
      on public.account_requests for all to authenticated
      using (public.is_admin())
      with check (public.is_admin());
  end if;
end
$$;

create or replace function public.handle_new_payroll_account()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Karyawan'
  );

  insert into public.profiles (id, full_name, role, employee_id)
  values (new.id, v_name, 'employee', null)
  on conflict (id) do nothing;

  insert into public.account_requests
    (user_id, email, full_name, requested_role, status)
  values
    (new.id, coalesce(new.email, ''), v_name, 'employee', 'pending')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

do $$
begin
  if not exists (
    select 1 from pg_trigger
    where tgname = 'on_auth_user_created_payroll'
      and tgrelid = 'auth.users'::regclass
      and not tgisinternal
  ) then
    create trigger on_auth_user_created_payroll
      after insert on auth.users
      for each row execute function public.handle_new_payroll_account();
  end if;
end
$$;

-- Verifikasi:
-- select user_id, email, full_name, requested_role, status, created_at
-- from public.account_requests order by created_at desc;
-- select id, full_name, role, employee_id from public.profiles order by full_name;
