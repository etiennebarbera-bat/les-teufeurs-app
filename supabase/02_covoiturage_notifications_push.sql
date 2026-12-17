-- Les Teufeurs — covoiturage, notifications et abonnements push
-- Exporté depuis le projet Supabase « les-teufeurs » le 17/12/2026 (état de production).
-- À exécuter après 01_schema.sql. Le script est idempotent autant que possible.
begin;

-- ---------------------------------------------------------------------------
-- 1. Colonnes ajoutées à profiles (préférences, visibilité, contact covoiturage)
-- ---------------------------------------------------------------------------
alter table public.profiles add column if not exists show_in_leaderboard boolean default true;
alter table public.profiles add column if not exists visible_dans_listes boolean default true;
alter table public.profiles add column if not exists notif_email boolean default true;
alter table public.profiles add column if not exists notif_push boolean default true;
alter table public.profiles add column if not exists contact_info text;
alter table public.profiles add column if not exists share_contact boolean default false;
grant select (show_in_leaderboard, visible_dans_listes, notif_email, notif_push, contact_info, share_contact),
      update (show_in_leaderboard, visible_dans_listes, notif_email, notif_push, contact_info, share_contact)
  on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------------
create table if not exists public.carpool_offers (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  driver_id uuid not null references public.profiles(id) on delete cascade,
  departure_city text not null,
  departure_time timestamptz not null,
  seats_total integer not null check (seats_total >= 1 and seats_total <= 8),
  seats_left integer not null check (seats_left >= 0),
  note text,
  status text not null default 'open' check (status in ('open','full','cancelled')),
  created_at timestamptz not null default now(),
  constraint carpool_offers_check check (seats_left <= seats_total)
);

create table if not exists public.carpool_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  passenger_id uuid not null references public.profiles(id) on delete cascade,
  offer_id uuid references public.carpool_offers(id) on delete cascade,
  departure_city text not null,
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  passenger_confirmed_at timestamptz,
  accepted_at timestamptz,
  constraint carpool_requests_status_allowed
    check (status in ('pending','accepted','confirmed','declined','cancelled','withdrawn'))
);

create table if not exists public.carpool_reports (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references public.carpool_offers(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}'::jsonb,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  email_sent_at timestamptz
);
create index if not exists notifications_user_unread_created_idx
  on public.notifications (user_id, created_at desc) where read_at is null;

create table if not exists public.notification_email_queue (
  id bigserial primary key,
  notification_id uuid not null unique references public.notifications(id) on delete cascade,
  recipient_email text not null,
  payload jsonb not null,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  attempts integer not null default 0,
  last_error text
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index if not exists push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- 3. RLS et droits
-- ---------------------------------------------------------------------------
alter table public.carpool_offers enable row level security;
alter table public.carpool_requests enable row level security;
alter table public.carpool_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_email_queue enable row level security; -- aucune policy : réservé au service_role
alter table public.push_subscriptions enable row level security;

-- Droits tels qu'en production. NB : anon a aussi tous les droits sur les trois tables
-- carpool_* en production ; RLS les bloque, mais un « revoke all … from anon » serait plus propre.
grant select, insert, update, delete on public.carpool_offers to authenticated;
grant select, insert, delete on public.carpool_requests to authenticated; -- les changements de statut passent par les RPC
grant select, insert, update, delete on public.carpool_reports to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.push_subscriptions to authenticated;

drop policy if exists carpool_offers_read_members on public.carpool_offers;
create policy carpool_offers_read_members on public.carpool_offers for select to authenticated
  using (public.is_valid_member());
drop policy if exists carpool_offers_insert_owner on public.carpool_offers;
create policy carpool_offers_insert_owner on public.carpool_offers for insert to authenticated
  with check (driver_id = (select auth.uid()) and public.is_valid_member());
drop policy if exists carpool_offers_update_owner on public.carpool_offers;
create policy carpool_offers_update_owner on public.carpool_offers for update to authenticated
  using (driver_id = (select auth.uid()) and public.is_valid_member())
  with check (driver_id = (select auth.uid()) and public.is_valid_member());

drop policy if exists carpool_requests_read_parties on public.carpool_requests;
create policy carpool_requests_read_parties on public.carpool_requests for select to authenticated
  using (passenger_id = (select auth.uid())
         or exists (select 1 from public.carpool_offers o
                    where o.id = carpool_requests.offer_id and o.driver_id = (select auth.uid())));
drop policy if exists carpool_requests_insert_passenger on public.carpool_requests;
create policy carpool_requests_insert_passenger on public.carpool_requests for insert to authenticated
  with check (passenger_id = (select auth.uid()) and public.is_valid_member()
              and exists (select 1 from public.carpool_offers o
                          where o.id = carpool_requests.offer_id and o.event_id = carpool_requests.event_id
                            and o.status = 'open' and o.seats_left > 0));
drop policy if exists carpool_requests_delete_passenger on public.carpool_requests;
create policy carpool_requests_delete_passenger on public.carpool_requests for delete to authenticated
  using (passenger_id = (select auth.uid()));

drop policy if exists signalements_admin on public.carpool_reports;
create policy signalements_admin on public.carpool_reports for select
  using (public.is_admin());
drop policy if exists signalements_creation on public.carpool_reports;
create policy signalements_creation on public.carpool_reports for insert
  with check (reporter_id = auth.uid() and public.is_valid_member());

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- NB : la production a aussi des doublons de ces policies
-- (« Members create/read/delete own push subscriptions »), identiques et inutiles.
drop policy if exists push_subscriptions_select_own on public.push_subscriptions;
create policy push_subscriptions_select_own on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
drop policy if exists push_subscriptions_insert_own on public.push_subscriptions;
create policy push_subscriptions_insert_own on public.push_subscriptions for insert to authenticated
  with check (user_id = (select auth.uid()));
drop policy if exists push_subscriptions_update_own on public.push_subscriptions;
create policy push_subscriptions_update_own on public.push_subscriptions for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists push_subscriptions_delete_own on public.push_subscriptions;
create policy push_subscriptions_delete_own on public.push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 4. Fonctions covoiturage (RPC appelées par l'app)
-- ---------------------------------------------------------------------------
create or replace function public.accept_carpool_request(p_request_id uuid)
returns void language plpgsql security definer set search_path = '' as $function$
DECLARE r public.carpool_requests%ROWTYPE; o public.carpool_offers%ROWTYPE;
BEGIN
  SELECT * INTO r FROM public.carpool_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
  SELECT * INTO o FROM public.carpool_offers WHERE id=r.offer_id FOR UPDATE;
  IF o.driver_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Seul le conducteur peut accepter'; END IF;
  IF r.status<>'pending' OR o.status<>'open' OR o.seats_left<1 THEN RAISE EXCEPTION 'Demande ou offre indisponible'; END IF;
  UPDATE public.carpool_offers SET seats_left=seats_left-1,
    status=CASE WHEN seats_left-1<=0 THEN 'full' ELSE 'open' END WHERE id=o.id;
  UPDATE public.carpool_requests SET status='accepted',passenger_confirmed_at=NULL,accepted_at=now() WHERE id=r.id;
END; $function$;

create or replace function public.driver_carpool_action(p_request_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $function$
DECLARE r public.carpool_requests%ROWTYPE; o public.carpool_offers%ROWTYPE;
BEGIN
  IF p_action<>'decline' THEN RAISE EXCEPTION 'Action inconnue'; END IF;
  SELECT * INTO r FROM public.carpool_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND OR r.status<>'pending' THEN RAISE EXCEPTION 'Demande introuvable ou terminée'; END IF;
  SELECT * INTO o FROM public.carpool_offers WHERE id=r.offer_id FOR UPDATE;
  IF o.driver_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Seul le conducteur peut refuser'; END IF;
  UPDATE public.carpool_requests SET status='declined' WHERE id=r.id;
END; $function$;

-- Délai de confirmation du passager : 24 h après l'acceptation, et au plus tard le début de l'événement.
create or replace function public.passenger_carpool_action(p_request_id uuid, p_action text)
returns void language plpgsql security definer set search_path = '' as $function$
DECLARE r public.carpool_requests%ROWTYPE; o public.carpool_offers%ROWTYPE; v_deadline timestamptz;
BEGIN
  IF p_action NOT IN ('confirm','withdraw') THEN RAISE EXCEPTION 'Action inconnue'; END IF;
  SELECT * INTO r FROM public.carpool_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND OR r.passenger_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Demande introuvable ou non autorisée'; END IF;
  SELECT * INTO o FROM public.carpool_offers WHERE id=r.offer_id FOR UPDATE;
  IF p_action='confirm' THEN
    SELECT coalesce(least(now()+interval '24 hours',e.date_debut),now()+interval '24 hours') INTO v_deadline FROM public.events e WHERE e.id=r.event_id;
    IF r.status<>'accepted' OR v_deadline IS NULL OR now()>v_deadline THEN
      IF r.status='accepted' THEN
        UPDATE public.carpool_requests SET status='withdrawn' WHERE id=r.id;
        UPDATE public.carpool_offers SET seats_left=least(seats_total,seats_left+1),status='open' WHERE id=o.id AND o.status<>'cancelled';
      END IF;
      RETURN;
    END IF;
    UPDATE public.carpool_requests SET status='confirmed',passenger_confirmed_at=now() WHERE id=r.id;
  ELSE
    IF r.status NOT IN ('pending','accepted','confirmed') THEN RAISE EXCEPTION 'Demande déjà terminée'; END IF;
    UPDATE public.carpool_requests SET status='withdrawn' WHERE id=r.id;
    IF r.status IN ('accepted','confirmed') THEN
      UPDATE public.carpool_offers SET seats_left=least(seats_total,seats_left+1),status='open' WHERE id=o.id AND o.status<>'cancelled';
    END IF;
  END IF;
END; $function$;

create or replace function public.get_carpool_contact(p_request_id uuid)
returns text language plpgsql stable security definer set search_path = '' as $function$
DECLARE v_contact text; v_other uuid; v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL THEN RETURN NULL; END IF;
  SELECT p.contact_info INTO v_contact
  FROM public.carpool_requests r
  JOIN public.carpool_offers o ON o.id = r.offer_id
  JOIN public.profiles p ON p.id = CASE WHEN r.passenger_id = v_uid THEN o.driver_id ELSE r.passenger_id END
  WHERE r.id = p_request_id
    AND r.status IN ('accepted','confirmed')
    AND v_uid IN (r.passenger_id, o.driver_id)
    AND p.share_contact IS TRUE
    AND NULLIF(btrim(p.contact_info), '') IS NOT NULL;
  RETURN v_contact;
END;
$function$;

-- Libère les places des passagers qui n'ont pas confirmé à temps.
-- NB : aucune tâche pg_cron ne l'appelle en production pour l'instant.
create or replace function public.expire_unconfirmed_carpool_requests()
returns integer language plpgsql security definer set search_path = '' as $function$
DECLARE n integer;
BEGIN
  WITH expired AS (
    UPDATE public.carpool_requests r SET status='withdrawn'
    FROM public.events e WHERE e.id=r.event_id AND r.status='accepted'
      AND (coalesce(r.accepted_at,r.created_at) + interval '24 hours' <= now() OR e.date_debut <= now())
    RETURNING r.id,r.offer_id
  ), released AS (
    UPDATE public.carpool_offers o SET seats_left=least(o.seats_total,o.seats_left+x.n),status='open'
    FROM (SELECT offer_id,count(*)::integer n FROM expired GROUP BY offer_id) x
    WHERE o.id=x.offer_id AND o.status<>'cancelled' RETURNING o.id
  ) SELECT count(*) INTO n FROM expired;
  RETURN coalesce(n,0);
END; $function$;

-- ---------------------------------------------------------------------------
-- 5. Fonctions de notification (déclencheurs)
-- ---------------------------------------------------------------------------
create or replace function public._insert_member_notification(p_user uuid, p_type text, payload jsonb)
returns void language plpgsql security definer set search_path = '' as $function$
BEGIN
  -- Triggers run server-side; target validity is checked below.
  IF p_user IS NOT NULL THEN
    INSERT INTO public.notifications(user_id,type,payload)
    SELECT p_user,p_type,coalesce(payload,'{}'::jsonb)
    WHERE EXISTS (SELECT 1 FROM public.profiles p WHERE p.id=p_user AND p.statut='VALIDE');
  END IF;
END; $function$;

create or replace function public.notify_carpool_change()
returns trigger language plpgsql security definer set search_path = '' as $function$
DECLARE v_driver uuid; v_passenger uuid; v_event uuid; v_title text; v_city text; v_time timestamptz;
BEGIN
  IF TG_TABLE_NAME='carpool_requests' THEN
    IF TG_OP='INSERT' THEN
      SELECT o.driver_id,o.event_id,o.departure_time,e.titre INTO v_driver,v_event,v_time,v_title
        FROM public.carpool_offers o LEFT JOIN public.events e ON e.id=o.event_id WHERE o.id=NEW.offer_id;
      PERFORM public._insert_member_notification(v_driver,'carpool_request',jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message','Nouvelle demande de covoiturage pour '||coalesce(v_title,'une soirée')));
    ELSIF TG_OP='UPDATE' AND OLD.status IS DISTINCT FROM NEW.status THEN
      SELECT o.driver_id,o.event_id,e.titre INTO v_driver,v_event,v_title
        FROM public.carpool_offers o LEFT JOIN public.events e ON e.id=o.event_id WHERE o.id=NEW.offer_id;
      IF NEW.status IN ('accepted','declined') THEN
        PERFORM public._insert_member_notification(NEW.passenger_id,'carpool_'||NEW.status,jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message',CASE WHEN NEW.status='accepted' THEN 'Ta demande de covoiturage a été acceptée.' ELSE 'Ta demande de covoiturage a été refusée.' END));
      ELSIF NEW.status='confirmed' THEN
        PERFORM public._insert_member_notification(v_driver,'carpool_passenger_confirmed',jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message','Un passager a confirmé sa place.'));
      ELSIF NEW.status IN ('cancelled','withdrawn') THEN
        PERFORM public._insert_member_notification(v_driver,'carpool_passenger_withdrew',jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message','Un passager a annulé sa demande de covoiturage.'));
      END IF;
    ELSIF TG_OP='DELETE' THEN
      SELECT o.driver_id INTO v_driver FROM public.carpool_offers o WHERE o.id=OLD.offer_id;
      PERFORM public._insert_member_notification(v_driver,'carpool_request_cancelled',jsonb_build_object('request_id',OLD.id,'event_id',OLD.event_id,'message','Un passager a supprimé sa demande de covoiturage.'));
    END IF;
  ELSIF TG_TABLE_NAME='carpool_offers' AND TG_OP='UPDATE' AND OLD.status IS DISTINCT FROM NEW.status AND NEW.status='cancelled' THEN
    FOR v_passenger IN SELECT r.passenger_id FROM public.carpool_requests r WHERE r.offer_id=NEW.id AND r.status IN ('pending','accepted','confirmed') LOOP
      PERFORM public._insert_member_notification(v_passenger,'carpool_offer_cancelled',jsonb_build_object('offer_id',NEW.id,'event_id',NEW.event_id,'message','Le conducteur a annulé son offre de covoiturage.'));
    END LOOP;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END; $function$;

create or replace function public.notify_new_valid_event()
returns trigger language plpgsql security definer set search_path = '' as $function$
DECLARE recipient record; v_payload jsonb;
BEGIN
  IF NEW.statut IS DISTINCT FROM 'VALIDE' THEN RETURN NEW; END IF;
  IF TG_OP='UPDATE' AND OLD.statut='VALIDE' THEN RETURN NEW; END IF;
  v_payload=jsonb_build_object('event_id',NEW.id,'title',NEW.titre,'date_debut',NEW.date_debut,'ville',NEW.ville,
    'message','Nouvel événement : '||NEW.titre);
  FOR recipient IN SELECT p.id FROM public.profiles p WHERE p.statut='VALIDE' LOOP
    PERFORM public._insert_member_notification(recipient.id,'new_event',v_payload);
  END LOOP;
  RETURN NEW;
END; $function$;

-- Met chaque notification en file d'attente e-mail (à envoyer par Brevo).
-- NB : rien ne consomme encore cette file en production.
create or replace function public.enqueue_notification_email()
returns trigger language plpgsql security definer set search_path = '' as $function$
BEGIN
  INSERT INTO public.notification_email_queue(notification_id,recipient_email,payload)
  SELECT NEW.id,p.email,NEW.payload FROM public.profiles p
  WHERE p.id=NEW.user_id AND p.statut='VALIDE' AND p.notif_email IS TRUE
    AND NULLIF(btrim(p.email),'') IS NOT NULL
  ON CONFLICT (notification_id) DO NOTHING;
  RETURN NEW;
END; $function$;

-- Droits d'exécution : seules les RPC appelées par l'app sont ouvertes aux membres.
revoke all on function public.accept_carpool_request(uuid) from public, anon;
revoke all on function public.driver_carpool_action(uuid, text) from public, anon;
revoke all on function public.passenger_carpool_action(uuid, text) from public, anon;
revoke all on function public.get_carpool_contact(uuid) from public, anon;
revoke all on function public.expire_unconfirmed_carpool_requests() from public, anon, authenticated;
revoke all on function public._insert_member_notification(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.accept_carpool_request(uuid) to authenticated;
grant execute on function public.driver_carpool_action(uuid, text) to authenticated;
grant execute on function public.passenger_carpool_action(uuid, text) to authenticated;
grant execute on function public.get_carpool_contact(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 6. Déclencheurs
-- ---------------------------------------------------------------------------
drop trigger if exists carpool_offers_notify on public.carpool_offers;
create trigger carpool_offers_notify after update of status on public.carpool_offers
  for each row execute function public.notify_carpool_change();
drop trigger if exists carpool_requests_notify_insert on public.carpool_requests;
create trigger carpool_requests_notify_insert after insert on public.carpool_requests
  for each row execute function public.notify_carpool_change();
drop trigger if exists carpool_requests_notify_update on public.carpool_requests;
create trigger carpool_requests_notify_update after update of status on public.carpool_requests
  for each row execute function public.notify_carpool_change();
drop trigger if exists carpool_requests_notify_delete on public.carpool_requests;
create trigger carpool_requests_notify_delete after delete on public.carpool_requests
  for each row execute function public.notify_carpool_change();
drop trigger if exists notifications_enqueue_email on public.notifications;
create trigger notifications_enqueue_email after insert on public.notifications
  for each row execute function public.enqueue_notification_email();
drop trigger if exists events_notify_new_valid on public.events;
create trigger events_notify_new_valid after insert or update of statut on public.events
  for each row execute function public.notify_new_valid_event();

-- NB : aucun déclencheur ni webhook n'appelle encore la fonction send-push quand une
-- notification est créée. Il faudra en ajouter un (webhook Supabase sur INSERT de
-- public.notifications, avec l'en-tête x-webhook-secret = PUSH_WEBHOOK_SECRET).

commit;
