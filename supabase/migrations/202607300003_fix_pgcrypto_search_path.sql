alter function public.register_participant(text, text, text, text, text, text, text)
  set search_path = public, extensions, pg_temp;

alter function public.get_registration_status(text, text, text)
  set search_path = public, extensions, pg_temp;

alter function public.submit_payment_proof(text, text, text, text)
  set search_path = public, extensions, pg_temp;

alter function public.check_in_ticket(text, text)
  set search_path = public, extensions, pg_temp;
