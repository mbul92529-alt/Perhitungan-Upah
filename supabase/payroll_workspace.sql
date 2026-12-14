-- Supabase setup: cloud workspace untuk aplikasi Perhitungan Upah
-- Jalankan seluruh SQL ini sekali di Supabase SQL Editor.
create table if not exists public.payroll_workspace (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.payroll_workspace enable row level security;

drop policy if exists "Admin can read own payroll workspace" on public.payroll_workspace;
create policy "Admin can read own payroll workspace"
on public.payroll_workspace for select
to authenticated
using (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "Admin can insert own payroll workspace" on public.payroll_workspace;
create policy "Admin can insert own payroll workspace"
on public.payroll_workspace for insert
to authenticated
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

drop policy if exists "Admin can update own payroll workspace" on public.payroll_workspace;
create policy "Admin can update own payroll workspace"
on public.payroll_workspace for update
to authenticated
using (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
)
with check (
  user_id = auth.uid()
  and exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin'
  )
);

grant select, insert, update on public.payroll_workspace to authenticated;
