update public.events
set ticket_price = null,
    registration_open = false
where slug = 'pin-11'
  and ticket_price = 1000
  and registration_open;

drop policy if exists "anon can upload payment proofs" on storage.objects;

update public.tickets t
set token_hash = encode(extensions.digest(t.token_hash, 'sha256'), 'hex')
from public.participants p
where p.id = t.participant_id
  and t.token_hash = p.portal_token_hash;

drop policy if exists "staff can read participants" on public.participants;
create policy "admin and verifier can read participants"
on public.participants
for select
to authenticated
using (public.current_staff_role() in ('admin', 'verifier'));

drop policy if exists "staff can read tickets" on public.tickets;
drop policy if exists "staff can read check ins" on public.check_ins;

create or replace function public.current_staff_role()
returns public.staff_role
language sql
stable
security definer
set search_path = pg_catalog
as $$
  select sp.role
  from public.staff_profiles sp
  where auth.uid() is not null
    and sp.user_id = auth.uid()
$$;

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
set search_path = pg_catalog, extensions
as $$
declare
  selected_event public.events%rowtype;
  existing_participant public.participants%rowtype;
  existing_payment public.payments%rowtype;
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

  select * into existing_participant
  from public.participants p
  where p.event_id = selected_event.id
    and lower(p.email) = normalized_email
  for update;

  if existing_participant.id is not null then
    select * into existing_payment
    from public.payments pay
    where pay.participant_id = existing_participant.id
    for update;

    if existing_payment.id is not null
       and existing_payment.status in ('waiting_payment', 'rejected', 'expired')
       and existing_payment.expires_at <= now() then
      if selected_event.capacity is not null and (
        select count(*)
        from public.participants p
        join public.payments pay on pay.participant_id = p.id
        where p.event_id = selected_event.id
          and (
            pay.status in ('waiting_review', 'approved')
            or (pay.status in ('waiting_payment', 'rejected') and pay.expires_at > now())
          )
      ) >= selected_event.capacity then
        raise exception 'event_full';
      end if;

      update public.participants
      set full_name = btrim(register_participant.full_name),
          email = normalized_email,
          phone = btrim(register_participant.phone),
          institution = btrim(register_participant.institution),
          participant_type = register_participant.participant_type,
          portal_token_hash = encode(extensions.digest(register_participant.portal_token, 'sha256'), 'hex'),
          created_at = now()
      where id = existing_participant.id;

      update public.payments
      set amount = selected_event.ticket_price,
          status = 'waiting_payment',
          expires_at = new_expires_at,
          reviewed_by = null,
          reviewed_at = null,
          rejection_reason = null,
          created_at = now()
      where id = existing_payment.id;

      insert into public.audit_logs (action, entity_type, entity_id, details)
      values ('participant_registration_reclaimed', 'participant', existing_participant.id, jsonb_build_object('event_id', selected_event.id));

      return query select existing_participant.registration_number, existing_payment.id, selected_event.ticket_price, new_expires_at;
      return;
    end if;

    raise exception 'email_already_registered';
  end if;

  if selected_event.capacity is not null and (
    select count(*)
    from public.participants p
    join public.payments pay on pay.participant_id = p.id
    where p.event_id = selected_event.id
      and (
        pay.status in ('waiting_review', 'approved')
        or (pay.status in ('waiting_payment', 'rejected') and pay.expires_at > now())
      )
  ) >= selected_event.capacity then
    raise exception 'event_full';
  end if;

  new_registration_number := 'PIN11-' || lpad(nextval('public.pin11_registration_number_seq'::regclass)::text, 6, '0');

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
    encode(extensions.digest(portal_token, 'sha256'), 'hex')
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

create or replace function public.submit_payment_proof(
  registration_number text,
  email text,
  portal_token text,
  proof_path text
)
returns table(payment_id uuid, status public.payment_status, submitted_proof_path text)
language plpgsql
security definer
set search_path = pg_catalog, extensions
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
    and p.portal_token_hash = encode(extensions.digest(submit_payment_proof.portal_token, 'sha256'), 'hex');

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
  if selected_payment.status in ('waiting_payment', 'rejected') and selected_payment.expires_at <= now() then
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
set search_path = pg_catalog, extensions
as $$
declare
  requester_id uuid := auth.uid();
  requester_role public.staff_role := public.current_staff_role();
  selected_payment public.payments%rowtype;
  selected_participant public.participants%rowtype;
  issued_ticket_number text;
begin
  if requester_id is null or requester_role is null or requester_role not in ('admin', 'verifier') then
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
    values (selected_participant.id, issued_ticket_number, encode(extensions.digest(selected_participant.portal_token_hash, 'sha256'), 'hex'))
    on conflict (participant_id) do update
    set ticket_number = excluded.ticket_number,
        token_hash = excluded.token_hash,
        revoked_at = null
    returning tickets.ticket_number into issued_ticket_number;

    update public.payments
    set status = 'approved',
        reviewed_by = requester_id,
        reviewed_at = now(),
        rejection_reason = null
    where id = selected_payment.id;
  else
    update public.payments
    set status = 'rejected',
        reviewed_by = requester_id,
        reviewed_at = now(),
        rejection_reason = btrim(reason)
    where id = selected_payment.id;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    requester_id,
    'payment_' || decision,
    'payment',
    selected_payment.id,
    jsonb_build_object('reason', case when decision = 'rejected' then btrim(reason) else null end)
  );

  return query select selected_payment.id, decision::public.payment_status, issued_ticket_number;
end;
$$;

create or replace function public.check_in_ticket(qr_token text, device text default null)
returns table(result text, participant_name text, ticket_number text, checked_in_at timestamptz)
language plpgsql
security definer
set search_path = pg_catalog, extensions
as $$
declare
  requester_id uuid := auth.uid();
  requester_role public.staff_role := public.current_staff_role();
  found_ticket public.tickets%rowtype;
  found_participant public.participants%rowtype;
  existing_check_in public.check_ins%rowtype;
begin
  if requester_id is null or requester_role is null or requester_role not in ('admin', 'scanner') then
    raise exception 'not_authorized';
  end if;

  select * into found_ticket from public.tickets
  where token_hash = encode(extensions.digest(qr_token, 'sha256'), 'hex') and revoked_at is null;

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
    values(found_ticket.id, requester_id, left(device, 500));
  exception when unique_violation then
    select * into existing_check_in from public.check_ins where ticket_id = found_ticket.id;
    return query select 'already_checked_in'::text, found_participant.full_name, found_ticket.ticket_number, existing_check_in.checked_in_at;
    return;
  end;

  return query select 'success'::text, found_participant.full_name, found_ticket.ticket_number, now();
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
set search_path = pg_catalog
as $$
declare
  requester_id uuid := auth.uid();
  requester_role public.staff_role := public.current_staff_role();
begin
  if requester_id is null or requester_role is null or requester_role not in ('admin', 'verifier') then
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

alter function public.get_registration_status(text, text, text)
  set search_path = pg_catalog, extensions;

revoke all on function public.current_staff_role() from public, anon, authenticated;
revoke all on function public.register_participant(text, text, text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.get_registration_status(text, text, text) from public, anon, authenticated;
revoke all on function public.submit_payment_proof(text, text, text, text) from public, anon, authenticated;
revoke all on function public.review_payment(uuid, text, text) from public, anon, authenticated;
revoke all on function public.check_in_ticket(text, text) from public, anon, authenticated;
revoke all on function public.dashboard_stats(text) from public, anon, authenticated;

grant execute on function public.current_staff_role() to authenticated;
grant execute on function public.register_participant(text, text, text, text, text, text, text) to service_role;
grant execute on function public.get_registration_status(text, text, text) to service_role;
grant execute on function public.submit_payment_proof(text, text, text, text) to service_role;
grant execute on function public.review_payment(uuid, text, text) to authenticated;
grant execute on function public.check_in_ticket(text, text) to authenticated;
grant execute on function public.dashboard_stats(text) to authenticated;

revoke all on public.events from anon, authenticated;
revoke all on public.participants from anon, authenticated;
revoke all on public.payments from anon, authenticated;
revoke all on public.tickets from anon, authenticated;
revoke all on public.staff_profiles from anon, authenticated;
revoke all on public.check_ins from anon, authenticated;
revoke all on public.audit_logs from anon, authenticated;
revoke all on sequence public.pin11_registration_number_seq from anon, authenticated;

grant select on public.events to anon, authenticated;
grant select on public.participants to authenticated;
grant select on public.payments to authenticated;
grant select on public.staff_profiles to authenticated;
grant select on public.audit_logs to authenticated;

create table if not exists public.request_rate_limits (
  rate_key text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 1 check (request_count > 0)
);

alter table public.request_rate_limits enable row level security;
revoke all on public.request_rate_limits from public, anon, authenticated;

alter table public.events
  add constraint events_capacity_nonnegative check (capacity is null or capacity >= 0) not valid,
  add constraint events_ticket_price_nonnegative check (ticket_price is null or ticket_price >= 0) not valid;

alter table public.payments
  add constraint payments_amount_nonnegative check (amount is null or amount >= 0) not valid,
  add constraint payments_rejection_reason_length check (rejection_reason is null or char_length(rejection_reason) <= 500) not valid;

create or replace function public.consume_rate_limit(
  rate_key text,
  window_seconds integer,
  max_requests integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog
as $$
declare
  current_count integer;
begin
  if rate_key is null or char_length(rate_key) <> 64
     or window_seconds < 1 or window_seconds > 86400
     or max_requests < 1 or max_requests > 1000 then
    raise exception 'invalid_rate_limit';
  end if;

  insert into public.request_rate_limits (rate_key, window_started_at, request_count)
  values (rate_key, now(), 1)
  on conflict (rate_key) do update
  set window_started_at = case
        when public.request_rate_limits.window_started_at <= now() - make_interval(secs => window_seconds) then now()
        else public.request_rate_limits.window_started_at
      end,
      request_count = case
        when public.request_rate_limits.window_started_at <= now() - make_interval(secs => window_seconds) then 1
        else public.request_rate_limits.request_count + 1
      end
  returning request_count into current_count;

  return current_count <= max_requests;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from public, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;
