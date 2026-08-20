create table if not exists public.peserta (
  kode_unik text primary key,
  nama_lengkap text not null,
  email text,
  no_whatsapp text,
  status_checkin boolean not null default false,
  waktu_checkin timestamptz,
  checkin_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists peserta_checkin_status_idx
  on public.peserta(status_checkin);

alter table public.peserta enable row level security;

create or replace function public.checkin_peserta(kode text)
returns table(
  result text,
  nama_lengkap text,
  waktu_checkin timestamptz,
  checkin_by uuid
)
language plpgsql
security definer
set search_path = pg_catalog, public
as $$
declare
  requester_id uuid := auth.uid();
  requester_role public.staff_role := public.current_staff_role();
  updated_participant public.peserta%rowtype;
  existing_participant public.peserta%rowtype;
begin
  if requester_id is null or requester_role is distinct from 'admin'::public.staff_role then
    raise exception 'not_authorized';
  end if;

  update public.peserta
  set
    status_checkin = true,
    waktu_checkin = clock_timestamp(),
    checkin_by = requester_id,
    updated_at = clock_timestamp()
  where public.peserta.kode_unik = btrim(kode)
    and status_checkin = false
  returning * into updated_participant;

  if updated_participant.kode_unik is not null then
    return query select
      'success'::text,
      updated_participant.nama_lengkap,
      updated_participant.waktu_checkin,
      updated_participant.checkin_by;
    return;
  end if;

  select * into existing_participant
  from public.peserta
  where public.peserta.kode_unik = btrim(kode);

  if existing_participant.kode_unik is null then
    return query select
      'invalid'::text,
      null::text,
      null::timestamptz,
      null::uuid;
    return;
  end if;

  return query select
    'already_checked_in'::text,
    existing_participant.nama_lengkap,
    existing_participant.waktu_checkin,
    existing_participant.checkin_by;
end;
$$;

revoke all on function public.checkin_peserta(text) from public, anon, authenticated;
grant execute on function public.checkin_peserta(text) to authenticated;
