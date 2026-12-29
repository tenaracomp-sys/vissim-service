-- Vissim License Management System — production-oriented Supabase schema
create extension if not exists pgcrypto;

create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  nim text not null,
  phone text not null,
  position text not null,
  bank_account text,
  created_at timestamptz not null default now()
);
create index if not exists users_nim_idx on public.users(nim);

create table if not exists public.loan_requests (
  id uuid primary key default gen_random_uuid(),
  registration_number text not null unique,
  user_id uuid not null references public.users(id) on delete restrict,
  software_name text not null default 'PTV Vissim 9',
  request_date date not null default current_date,
  planned_start_date date not null,
  planned_end_date date not null,
  purpose text not null,
  status text not null default 'PENDING'
    check (status in ('PENDING','APPROVED','ACTIVE','REJECTED','EXPIRED')),
  rejection_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint planned_dates_valid check (planned_end_date >= planned_start_date)
);
create index if not exists loan_requests_status_idx on public.loan_requests(status);
create index if not exists loan_requests_user_idx on public.loan_requests(user_id);
create index if not exists loan_requests_created_idx on public.loan_requests(created_at desc);

create table if not exists public.admin_users (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'admin' check (role in ('admin')),
  created_at timestamptz not null default now()
);

create table if not exists public.license_activations (
  id uuid primary key default gen_random_uuid(),
  loan_request_id uuid not null unique references public.loan_requests(id) on delete cascade,
  approved_by uuid references public.admin_users(id),
  approval_date date,
  activation_date date not null,
  expiration_date date not null,
  admin_notes text,
  created_at timestamptz not null default now(),
  constraint activation_dates_valid check (expiration_date > activation_date)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references public.admin_users(id),
  loan_request_id uuid references public.loan_requests(id),
  action text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.lookup_attempts (
  ip_hash text primary key,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0
);

-- Atomic public submission, callable only by trusted Edge Function (service role).
create or replace function public.submit_loan_request(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  new_user_id uuid;
  new_request_id uuid;
begin
  insert into public.users(full_name,nim,phone,position,bank_account)
  values (
    trim(payload->>'full_name'),
    trim(payload->>'nim'),
    trim(payload->>'phone'),
    trim(payload->>'position'),
    nullif(trim(payload->>'bank_account'),'')
  ) returning id into new_user_id;

  insert into public.loan_requests(
    registration_number,user_id,software_name,request_date,
    planned_start_date,planned_end_date,purpose,status
  ) values (
    payload->>'registration_number',new_user_id,'PTV Vissim 9',
    coalesce((payload->>'request_date')::date,current_date),
    (payload->>'planned_start_date')::date,
    (payload->>'planned_end_date')::date,
    trim(payload->>'purpose'),'PENDING'
  ) returning id into new_request_id;

  return jsonb_build_object('id',new_request_id,'registration_number',payload->>'registration_number');
end;
$$;
revoke all on function public.submit_loan_request(jsonb) from public, anon, authenticated;
grant execute on function public.submit_loan_request(jsonb) to service_role;

-- Enable RLS. Public clients cannot directly read or write student tables.
alter table public.users enable row level security;
alter table public.loan_requests enable row level security;
alter table public.admin_users enable row level security;
alter table public.license_activations enable row level security;
alter table public.audit_logs enable row level security;
alter table public.lookup_attempts enable row level security;

drop policy if exists "public can submit applicant profile" on public.users;
drop policy if exists "public can submit loan request" on public.loan_requests;
drop policy if exists "admins can read users" on public.users;
drop policy if exists "admins can update users" on public.users;
drop policy if exists "admins can manage loan requests" on public.loan_requests;
drop policy if exists "admins can manage activations" on public.license_activations;
drop policy if exists "admins can read admin users" on public.admin_users;
drop policy if exists "admins can manage audit logs" on public.audit_logs;

create policy "admin reads users" on public.users for select to authenticated
 using (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin updates users" on public.users for update to authenticated
 using (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'))
 with check (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin reads loan requests" on public.loan_requests for select to authenticated
 using (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin updates loan requests" on public.loan_requests for update to authenticated
 using (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'))
 with check (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin reads activations" on public.license_activations for select to authenticated
 using (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin inserts activations" on public.license_activations for insert to authenticated
 with check (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin updates activations" on public.license_activations for update to authenticated
 using (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'))
 with check (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin reads admin profile" on public.admin_users for select to authenticated
 using (auth_user_id=auth.uid());
create policy "admin reads audit logs" on public.audit_logs for select to authenticated
 using (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));
create policy "admin inserts audit logs" on public.audit_logs for insert to authenticated
 with check (exists(select 1 from public.admin_users a where a.auth_user_id=auth.uid() and a.role='admin'));

-- Automatically update updated_at when a request changes.
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at=now(); return new; end; $$;
drop trigger if exists loan_requests_updated_at on public.loan_requests;
create trigger loan_requests_updated_at before update on public.loan_requests
for each row execute function public.set_updated_at();
