-- SISTEM UPAH HAJE - TANPA LOGIN PASSWORD
-- Jalankan seluruh skrip ini di Supabase > SQL Editor.
-- Tabel tidak dibuka untuk publik. Slip hanya diambil melalui token akses acak.

create extension if not exists pgcrypto;

create table if not exists public.employees (
 id uuid primary key default gen_random_uuid(),
 name text not null,
 job_title text,
 daily_rate numeric(14,2) not null default 0,
 active boolean not null default true,
 access_token_hash text unique,
 created_at timestamptz not null default now()
);

create table if not exists public.attendance (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.employees(id) on delete cascade,
 work_date date not null,
 status text not null check (status in ('0','0.5','1','S')),
 unique(employee_id,work_date)
);

create table if not exists public.payroll_items (
 id uuid primary key default gen_random_uuid(),
 employee_id uuid not null references public.employees(id) on delete cascade,
 item_date date not null,
 kind text not null,
 amount numeric(14,2) not null default 0 check(amount >= 0),
 notes text,
 created_at timestamptz not null default now()
);

alter table public.employees enable row level security;
alter table public.attendance enable row level security;
alter table public.payroll_items enable row level security;
revoke all on public.employees, public.attendance, public.payroll_items from anon, authenticated;

-- Fungsi hanya mengembalikan data milik pemegang token yang cocok.
create or replace function public.get_my_payroll_slip(p_token text, p_month text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
 v_employee public.employees%rowtype;
 v_result jsonb;
begin
 if p_token is null or length(p_token) < 32 or p_month !~ '^[0-9]{4}-[0-9]{2}$' then
   return jsonb_build_object('error','invalid_request');
 end if;

 select * into v_employee
 from public.employees
 where access_token_hash = encode(digest(p_token, 'sha256'),'hex')
   and active = true;

 if not found then
   return jsonb_build_object('error','not_found');
 end if;

 select jsonb_build_object(
   'employee', jsonb_build_object(
      'name',v_employee.name,
      'job_title',v_employee.job_title,
      'daily_rate',v_employee.daily_rate
   ),
   'attendance', coalesce((
      select jsonb_agg(jsonb_build_object('work_date',a.work_date,'status',a.status) order by a.work_date)
      from public.attendance a
      where a.employee_id=v_employee.id
        and to_char(a.work_date,'YYYY-MM')=p_month
   ),'[]'::jsonb),
   'items', coalesce((
      select jsonb_agg(jsonb_build_object('item_date',i.item_date,'kind',i.kind,'amount',i.amount,'notes',i.notes) order by i.item_date,i.created_at)
      from public.payroll_items i
      where i.employee_id=v_employee.id
        and to_char(i.item_date,'YYYY-MM')=p_month
   ),'[]'::jsonb)
 ) into v_result;

 return v_result;
end;
$$;

revoke all on function public.get_my_payroll_slip(text,text) from public;
grant execute on function public.get_my_payroll_slip(text,text) to anon, authenticated;

-- PENGATURAN DATA OLEH HRD:
-- Tambah karyawan melalui Table Editor (employees).
-- Buat token pribadi dengan perintah SQL berikut, satu per karyawan:
-- select encode(gen_random_bytes(32),'hex') as token_pribadi;
-- Salin token yang dihasilkan, lalu simpan HASH-nya:
-- update public.employees
-- set access_token_hash = encode(digest('TEMPEL_TOKEN_DI_SINI','sha256'),'hex')
-- where id = 'UUID_KARYAWAN';
--
-- Tautan pribadi:
-- https://USERNAME.github.io/NAMA-REPO/?akses=TOKEN&bulan=2026-12
--
-- Input absensi dan komponen upah dilakukan HRD melalui Supabase Table Editor.
-- JANGAN pernah menyimpan token asli atau data upah di repository GitHub.
-- Jangan berikan service_role key kepada siapa pun. Hanya gunakan anon/publishable key.
