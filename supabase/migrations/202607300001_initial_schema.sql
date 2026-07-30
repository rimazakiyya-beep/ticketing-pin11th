create extension if not exists pgcrypto;

create type public.payment_status as enum ('waiting_payment', 'waiting_review', 'approved', 'rejected', 'expired');
create type public.staff_role as enum ('admin', 'verifier', 'scanner');

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  edition integer,
  starts_at timestamptz,
  date_is_tentative boolean not null default true,
  venue text,
  capacity integer,
  ticket_price integer,
  registration_open boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete restrict,
  registration_number text not null unique,
  full_name text not null,
  email text not null,
  phone text not null,
  institution text not null,
  participant_type text not null check (participant_type in ('student', 'general')),
  created_at timestamptz not null default now(),
  unique (event_id, email)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null unique references public.participants(id) on delete cascade,
  amount integer,
  proof_path text,
  status public.payment_status not null default 'waiting_payment',
  expires_at timestamptz not null,
  reviewed_by uuid references auth.users(id),
  reviewed_at timestamptz,
  rejection_reason text,
  created_at timestamptz not null default now()
);

create table public.tickets (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null unique references public.participants(id) on delete cascade,
  ticket_number text not null unique,
  token_hash text not null unique,
  issued_at timestamptz not null default now(),
  revoked_at timestamptz
);

create table public.staff_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  role public.staff_role not null,
  created_at timestamptz not null default now()
);

create table public.check_ins (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null unique references public.tickets(id) on delete restrict,
  checked_in_by uuid not null references auth.users(id),
  checked_in_at timestamptz not null default now(),
  device_info text
);

create index participants_event_idx on public.participants(event_id);
create index payments_status_idx on public.payments(status);
create index check_ins_time_idx on public.check_ins(checked_in_at desc);

alter table public.events enable row level security;
alter table public.participants enable row level security;
alter table public.payments enable row level security;
alter table public.tickets enable row level security;
alter table public.staff_profiles enable row level security;
alter table public.check_ins enable row level security;

create function public.current_staff_role()
returns public.staff_role
language sql
stable
security definer
set search_path = public
as $$
  select role from public.staff_profiles where user_id = auth.uid()
$$;

create policy "events are publicly readable" on public.events for select using (true);
create policy "staff can read participants" on public.participants for select to authenticated using (public.current_staff_role() is not null);
create policy "staff can read payments" on public.payments for select to authenticated using (public.current_staff_role() in ('admin', 'verifier'));
create policy "staff can read tickets" on public.tickets for select to authenticated using (public.current_staff_role() is not null);
create policy "staff can read check ins" on public.check_ins for select to authenticated using (public.current_staff_role() is not null);
create policy "staff can read own profile" on public.staff_profiles for select to authenticated using (user_id = auth.uid());

create function public.check_in_ticket(qr_token text, device text default null)
returns table(result text, participant_name text, ticket_number text, checked_in_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  found_ticket public.tickets%rowtype;
  found_participant public.participants%rowtype;
  existing_check_in public.check_ins%rowtype;
begin
  if public.current_staff_role() not in ('admin', 'scanner') then
    raise exception 'not_authorized';
  end if;

  select * into found_ticket from public.tickets
  where token_hash = encode(digest(qr_token, 'sha256'), 'hex') and revoked_at is null;

  if found_ticket.id is null then
    return query select 'invalid'::text, null::text, null::text, null::timestamptz;
    return;
  end if;

  select * into found_participant from public.participants where id = found_ticket.participant_id;
  select * into existing_check_in from public.check_ins where ticket_id = found_ticket.id;

  if existing_check_in.id is not null then
    return query select 'already_checked_in'::text, found_participant.full_name, found_ticket.ticket_number, existing_check_in.checked_in_at;
    return;
  end if;

  begin
    insert into public.check_ins(ticket_id, checked_in_by, device_info)
    values(found_ticket.id, auth.uid(), device);
  exception when unique_violation then
    select * into existing_check_in from public.check_ins where ticket_id = found_ticket.id;
    return query select 'already_checked_in'::text, found_participant.full_name, found_ticket.ticket_number, existing_check_in.checked_in_at;
    return;
  end;

  return query select 'success'::text, found_participant.full_name, found_ticket.ticket_number, now();
end;
$$;

revoke all on function public.check_in_ticket(text, text) from public;
grant execute on function public.check_in_ticket(text, text) to authenticated;

insert into public.events (slug, name, edition, starts_at, date_is_tentative, venue, capacity, registration_open)
values ('pin-11', 'Pekan Ilmiah Nasional', 11, '2026-09-20 09:00:00+07', true, 'Gedung Serba Guna (GSG) Universitas Lampung', 1000, false);
