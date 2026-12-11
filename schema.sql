-- Jalankan di Supabase SQL Editor.
create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 full_name text not null,
 role text not null default 'employee' check (role in ('admin','employee')),
 created_at timestamptz default now()
);
create table if not exists public.employees (
 id uuid primary key default gen_random_uuid(),
 profile_id uuid unique references public.profiles(id) on delete set null,
 name text not null,
 job_title text,
 daily_rate numeric(14,2) not null default 0,
 overtime_rate numeric(14,2) not null default 0,
 active boolean not null default true,
 created_at timestamptz default now()
);
create table if not exists public.attendance (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.employees(id) on delete cascade,
 work_date date not null,
 status text not null check (status in ('0','0.5','1','S')),
 created_at timestamptz default now(),
 unique(employee_id,work_date)
);
create table if not exists public.payroll_items (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.employees(id) on delete cascade,
 item_date date not null,
 kind text not null,
 amount numeric(14,2) not null default 0 check(amount >= 0),
 notes text,
 created_at timestamptz default now()
);
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.profiles where id=auth.uid() and role='admin'); $$;
create or replace function public.my_employee_id()
returns uuid language sql stable security definer set search_path=public
as $$ select id from public.employees where profile_id=auth.uid() limit 1; $$;
alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.attendance enable row level security;
alter table public.payroll_items enable row level security;
drop policy if exists "profiles read own or admin" on public.profiles;
create policy "profiles read own or admin" on public.profiles for select using(id=auth.uid() or public.is_admin());
drop policy if exists "admin manage profiles" on public.profiles;
create policy "admin manage profiles" on public.profiles for all using(public.is_admin()) with check(public.is_admin());
drop policy if exists "employee read own employee row" on public.employees;
create policy "employee read own employee row" on public.employees for select using(profile_id=auth.uid() or public.is_admin());
drop policy if exists "admin manage employees" on public.employees;
create policy "admin manage employees" on public.employees for all using(public.is_admin()) with check(public.is_admin());
drop policy if exists "attendance admin all employee own read" on public.attendance;
create policy "attendance admin all employee own read" on public.attendance for select using(public.is_admin() or employee_id=public.my_employee_id());
drop policy if exists "attendance admin write" on public.attendance;
create policy "attendance admin write" on public.attendance for all using(public.is_admin()) with check(public.is_admin());
drop policy if exists "payroll admin all employee own read" on public.payroll_items;
create policy "payroll admin all employee own read" on public.payroll_items for select using(public.is_admin() or employee_id=public.my_employee_id());
drop policy if exists "payroll admin write" on public.payroll_items;
create policy "payroll admin write" on public.payroll_items for all using(public.is_admin()) with check(public.is_admin());
-- PENTING: buat user lewat Authentication dahulu, lalu isi profil.
-- Contoh untuk admin (ganti UUID dan nama):
-- insert into public.profiles(id,full_name,role) values('AUTH-USER-UUID','Admin HRD','admin');
-- Untuk setiap karyawan: buat Auth user, lalu insert profile role employee,
-- dan hubungkan employees.profile_id ke UUID tersebut.
