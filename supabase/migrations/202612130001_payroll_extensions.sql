-- Migration lanjutan Sistem Upah PT Haje Sekula Utamaindo
alter table public.payroll
  add column if not exists base_pay numeric(15,2) not null default 0,
  add column if not exists total_pay numeric(15,2) not null default 0;

create index if not exists attendance_employee_date_idx
  on public.attendance(employee_id, work_date desc);
create index if not exists payroll_employee_period_idx
  on public.payroll(employee_id, period_start desc);
create index if not exists transactions_date_idx
  on public.transactions(transaction_date desc);

-- Kunci tabel sensitif hanya untuk role yang telah diautentikasi dan lolos RLS.
-- Pastikan RLS tetap aktif pada seluruh tabel.
alter table public.profiles enable row level security;
alter table public.employees enable row level security;
alter table public.attendance enable row level security;
alter table public.payroll enable row level security;
alter table public.transactions enable row level security;
