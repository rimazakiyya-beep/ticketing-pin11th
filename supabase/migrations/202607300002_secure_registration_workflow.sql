alter table public.participants
  add column if not exists portal_token_hash text;

create unique index if not exists participants_portal_token_hash_idx
  on public.participants (portal_token_hash)
  where portal_token_hash is not null;

create unique index if not exists participants_event_email_ci_idx
  on public.participants (event_id, lower(email));

create sequence if not exists public.pin11_registration_number_seq;

do $$
declare
  highest_number bigint;
  sequence_value bigint;
  sequence_called boolean;
begin
  select max(substring(registration_number from '^PIN11-([0-9]+)$')::bigint)
  into highest_number
  from public.participants
  where registration_number ~ '^PIN11-[0-9]+$';

  select last_value, is_called
  into sequence_value, sequence_called
  from public.pin11_registration_number_seq;

  if highest_number is not null and (highest_number > sequence_value or (highest_number = sequence_value and not sequence_called)) then
    perform setval('public.pin11_registration_number_seq', highest_number, true);
  end if;
end;
$$;

create table if not exists public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.audit_logs enable row level security;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'payment-proofs',
  'payment-proofs',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
on conflict (id) do update
set name = excluded.name,
    public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "anon can upload payment proofs" on storage.objects;
create policy "anon can upload payment proofs"
on storage.objects
for insert
to anon
with check (
  bucket_id = 'payment-proofs'
  and name ~ '^PIN11-[0-9]+/[0-9a-fA-F-]{36}\.(jpg|jpeg|png|webp|pdf)$'
);

drop policy if exists "staff can read payment proofs" on storage.objects;
create policy "staff can read payment proofs"
on storage.objects
for select
to authenticated
using (
  bucket_id = 'payment-proofs'
  and public.current_staff_role() in ('admin', 'verifier')
);

drop policy if exists "admins can read audit logs" on public.audit_logs;
create policy "admins can read audit logs"
on public.audit_logs
for select
to authenticated
using (public.current_staff_role() = 'admin');

create or replace function public.register_participant(
  event_slug text,
  full_name text,
  email text,
  phone text,
  institution text,
  participant_type text,
  portal_token text
)
returns table(registration_number text, payment_id uuid, amount integer, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  selected_event public.events%rowtype;
  new_participant_id uuid;
  new_registration_number text;
  normalized_email text := lower(btrim(email));
  new_payment_id uuid;
  new_expires_at timestamptz := now() + interval '24 hours';
begin
  if event_slug is null or btrim(event_slug) = '' then
    raise exception 'invalid_event_slug';
  end if;
  if full_name is null or char_length(btrim(full_name)) < 2 or char_length(btrim(full_name)) > 150 then
    raise exception 'invalid_full_name';
  end if;
  if normalized_email !~* '^[A-Z0-9._%+\-]+@[A-Z0-9.\-]+\.[A-Z]{2,}$' then
    raise exception 'invalid_email';
  end if;
  if phone is null or btrim(phone) !~ '^\+?[0-9][0-9 ()-]{7,19}$' then
    raise exception 'invalid_phone';
  end if;
  if institution is null or char_length(btrim(institution)) < 2 or char_length(btrim(institution)) > 200 then
    raise exception 'invalid_institution';
  end if;
  if participant_type is null or participant_type not in ('student', 'general') then
    raise exception 'invalid_participant_type';
  end if;
  if portal_token is null or char_length(portal_token) < 32 or char_length(portal_token) > 512 then
    raise exception 'invalid_portal_token';
  end if;

  select * into selected_event
  from public.events
  where slug = btrim(event_slug)
  for update;

  if selected_event.id is null then
    raise exception 'event_not_found';
  end if;
  if not selected_event.registration_open then
    raise exception 'registration_closed';
  end if;
  if selected_event.ticket_price is null or selected_event.ticket_price < 0 then
    raise exception 'ticket_price_unavailable';
  end if;
  if selected_event.capacity is not null and (
    select count(*) from public.participants where event_id = selected_event.id
  ) >= selected_event.capacity then
    raise exception 'event_full';
  end if;
  if exists (
    select 1 from public.participants p
    where p.event_id = selected_event.id and lower(p.email) = normalized_email
  ) then
    raise exception 'email_already_registered';
  end if;

  new_registration_number := 'PIN11-' || lpad(nextval('public.pin11_registration_number_seq')::text, 6, '0');

  insert into public.participants (
    event_id,
    registration_number,
    full_name,
    email,
    phone,
    institution,
    participant_type,
    portal_token_hash
  ) values (
    selected_event.id,
    new_registration_number,
    btrim(full_name),
    normalized_email,
    btrim(phone),
    btrim(institution),
    participant_type,
    encode(digest(portal_token, 'sha256'), 'hex')
  )
  returning id into new_participant_id;

  insert into public.payments (participant_id, amount, expires_at)
  values (new_participant_id, selected_event.ticket_price, new_expires_at)
  returning id into new_payment_id;

  insert into public.audit_logs (action, entity_type, entity_id, details)
  values ('participant_registered', 'participant', new_participant_id, jsonb_build_object('event_id', selected_event.id));

  return query select new_registration_number, new_payment_id, selected_event.ticket_price, new_expires_at;
exception
  when unique_violation then
    raise exception 'registration_conflict';
end;
$$;

create or replace function public.get_registration_status(
  registration_number text,
  email text,
  portal_token text
)
returns table(
  participant_registration_number text,
  participant_full_name text,
  participant_email text,
  participant_phone text,
  participant_institution text,
  participant_type text,
  payment_amount integer,
  payment_status public.payment_status,
  payment_expires_at timestamptz,
  payment_proof_path text,
  ticket_number text,
  ticket_issued_at timestamptz,
  checked_in_at timestamptz
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  selected_participant public.participants%rowtype;
begin
  if registration_number is null or email is null or portal_token is null then
    raise exception 'invalid_credentials';
  end if;

  select * into selected_participant
  from public.participants p
  where p.registration_number = btrim(get_registration_status.registration_number)
    and lower(p.email) = lower(btrim(get_registration_status.email))
    and p.portal_token_hash = encode(digest(get_registration_status.portal_token, 'sha256'), 'hex');

  if selected_participant.id is null then
    raise exception 'registration_not_found';
  end if;

  update public.payments
  set status = 'expired'
  where participant_id = selected_participant.id
    and status = 'waiting_payment'
    and expires_at <= now();

  return query
  select
    p.registration_number,
    p.full_name,
    p.email,
    p.phone,
    p.institution,
    p.participant_type,
    pay.amount,
    pay.status,
    pay.expires_at,
    pay.proof_path,
    t.ticket_number,
    t.issued_at,
    ci.checked_in_at
  from public.participants p
  join public.payments pay on pay.participant_id = p.id
  left join public.tickets t on t.participant_id = p.id and t.revoked_at is null
  left join public.check_ins ci on ci.ticket_id = t.id
  where p.id = selected_participant.id;
end;
$$;

create or replace function public.submit_payment_proof(
  registration_number text,
  email text,
  portal_token text,
  proof_path text
)
returns table(payment_id uuid, status public.payment_status, submitted_proof_path text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  selected_participant public.participants%rowtype;
  selected_payment public.payments%rowtype;
begin
  if registration_number is null or email is null or portal_token is null or proof_path is null then
    raise exception 'invalid_submission';
  end if;

  select * into selected_participant
  from public.participants p
  where p.registration_number = btrim(submit_payment_proof.registration_number)
    and lower(p.email) = lower(btrim(submit_payment_proof.email))
    and p.portal_token_hash = encode(digest(submit_payment_proof.portal_token, 'sha256'), 'hex');

  if selected_participant.id is null then
    raise exception 'registration_not_found';
  end if;
  if proof_path !~ ('^' || selected_participant.registration_number || '/[0-9a-fA-F-]{36}\.(jpg|jpeg|png|webp|pdf)$') then
    raise exception 'invalid_proof_path';
  end if;
  if not exists (
    select 1 from storage.objects
    where bucket_id = 'payment-proofs' and name = proof_path
  ) then
    raise exception 'proof_not_found';
  end if;

  select * into selected_payment
  from public.payments
  where participant_id = selected_participant.id
  for update;

  if selected_payment.id is null then
    raise exception 'payment_not_found';
  end if;
  if selected_payment.status = 'waiting_payment' and selected_payment.expires_at <= now() then
    update public.payments set status = 'expired' where id = selected_payment.id;
    return query select selected_payment.id, 'expired'::public.payment_status, null::text;
    return;
  end if;
  if selected_payment.status = 'waiting_review' and selected_payment.proof_path = proof_path then
    return query select selected_payment.id, selected_payment.status, selected_payment.proof_path;
    return;
  end if;
  if selected_payment.status not in ('waiting_payment', 'rejected') then
    raise exception 'invalid_payment_status';
  end if;

  update public.payments
  set proof_path = submit_payment_proof.proof_path,
      status = 'waiting_review',
      rejection_reason = null,
      reviewed_by = null,
      reviewed_at = null
  where id = selected_payment.id
  returning payments.id, payments.status, payments.proof_path
  into selected_payment.id, selected_payment.status, selected_payment.proof_path;

  insert into public.audit_logs (action, entity_type, entity_id, details)
  values ('payment_proof_submitted', 'payment', selected_payment.id, jsonb_build_object('proof_path', selected_payment.proof_path));

  return query select selected_payment.id, selected_payment.status, selected_payment.proof_path;
end;
$$;

create or replace function public.review_payment(
  payment_id uuid,
  decision text,
  reason text default null
)
returns table(reviewed_payment_id uuid, status public.payment_status, ticket_number text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  selected_payment public.payments%rowtype;
  selected_participant public.participants%rowtype;
  issued_ticket_number text;
begin
  if public.current_staff_role() not in ('admin', 'verifier') then
    raise exception 'not_authorized';
  end if;
  if decision not in ('approved', 'rejected') then
    raise exception 'invalid_decision';
  end if;
  if decision = 'rejected' and (reason is null or btrim(reason) = '') then
    raise exception 'rejection_reason_required';
  end if;

  select * into selected_payment
  from public.payments
  where id = review_payment.payment_id
  for update;

  if selected_payment.id is null then
    raise exception 'payment_not_found';
  end if;

  select * into selected_participant
  from public.participants
  where id = selected_payment.participant_id;

  if selected_payment.status = decision::public.payment_status then
    select t.ticket_number into issued_ticket_number
    from public.tickets t
    where t.participant_id = selected_participant.id;
    return query select selected_payment.id, selected_payment.status, issued_ticket_number;
    return;
  end if;
  if selected_payment.status <> 'waiting_review' then
    raise exception 'payment_not_waiting_review';
  end if;

  if decision = 'approved' then
    if selected_participant.portal_token_hash is null then
      raise exception 'participant_token_unavailable';
    end if;
    issued_ticket_number := 'TKT-' || selected_participant.registration_number;
    insert into public.tickets (participant_id, ticket_number, token_hash)
    values (selected_participant.id, issued_ticket_number, selected_participant.portal_token_hash)
    on conflict (participant_id) do update
    set ticket_number = excluded.ticket_number,
        token_hash = excluded.token_hash,
        revoked_at = null
    returning tickets.ticket_number into issued_ticket_number;

    update public.payments
    set status = 'approved',
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        rejection_reason = null
    where id = selected_payment.id;
  else
    update public.payments
    set status = 'rejected',
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        rejection_reason = btrim(reason)
    where id = selected_payment.id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'payment_' || decision,
    'payment',
    selected_payment.id,
    jsonb_build_object('reason', case when decision = 'rejected' then btrim(reason) else null end)
  );

  return query select selected_payment.id, decision::public.payment_status, issued_ticket_number;
end;
$$;

create or replace function public.dashboard_stats(event_slug text default null)
returns table(
  total_participants bigint,
  waiting_payment bigint,
  waiting_review bigint,
  approved bigint,
  rejected bigint,
  expired bigint,
  checked_in bigint,
  approved_revenue bigint
)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if public.current_staff_role() is null then
    raise exception 'not_authorized';
  end if;

  return query
  select
    count(*)::bigint,
    count(*) filter (where pay.status = 'waiting_payment')::bigint,
    count(*) filter (where pay.status = 'waiting_review')::bigint,
    count(*) filter (where pay.status = 'approved')::bigint,
    count(*) filter (where pay.status = 'rejected')::bigint,
    count(*) filter (where pay.status = 'expired')::bigint,
    count(ci.id)::bigint,
    coalesce(sum(pay.amount) filter (where pay.status = 'approved'), 0)::bigint
  from public.participants p
  join public.events e on e.id = p.event_id
  join public.payments pay on pay.participant_id = p.id
  left join public.tickets t on t.participant_id = p.id and t.revoked_at is null
  left join public.check_ins ci on ci.ticket_id = t.id
  where dashboard_stats.event_slug is null or e.slug = dashboard_stats.event_slug;
end;
$$;

revoke all on function public.register_participant(text, text, text, text, text, text, text) from public;
revoke all on function public.get_registration_status(text, text, text) from public;
revoke all on function public.submit_payment_proof(text, text, text, text) from public;
revoke all on function public.review_payment(uuid, text, text) from public;
revoke all on function public.dashboard_stats(text) from public;

grant execute on function public.register_participant(text, text, text, text, text, text, text) to anon;
grant execute on function public.get_registration_status(text, text, text) to anon;
grant execute on function public.submit_payment_proof(text, text, text, text) to anon;
grant execute on function public.review_payment(uuid, text, text) to authenticated;
grant execute on function public.dashboard_stats(text) to authenticated;

revoke all on public.audit_logs from anon, authenticated;
grant select on public.audit_logs to authenticated;
