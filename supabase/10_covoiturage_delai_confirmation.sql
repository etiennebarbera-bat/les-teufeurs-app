-- Les Teufeurs · délai de confirmation du passager (appliqué le 17/12/2026)
-- Règle validée par Etienne le 17/12/2026 :
--   24 h après l'acceptation, mais au plus tard 3 h avant le départ.
--   Si l'acceptation arrive trop tard, le passager garde au moins 1 h (sans dépasser le départ).
--   Rappel 4 h avant l'échéance, puis la place est libérée (statut 'expired').

-- 1. Nouveau statut et colonnes
ALTER TABLE public.carpool_requests DROP CONSTRAINT carpool_requests_status_allowed;
ALTER TABLE public.carpool_requests ADD CONSTRAINT carpool_requests_status_allowed
  CHECK (status = ANY (ARRAY['pending','accepted','confirmed','declined','cancelled','withdrawn','expired']));
ALTER TABLE public.carpool_requests
  ADD COLUMN IF NOT EXISTS confirm_deadline timestamptz,
  ADD COLUMN IF NOT EXISTS reminder_sent_at timestamptz;

-- 2. Calcul de l'échéance
CREATE OR REPLACE FUNCTION public.carpool_confirm_deadline(p_accepted_at timestamptz, p_departure timestamptz)
RETURNS timestamptz LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
  SELECT CASE WHEN p_departure IS NULL THEN p_accepted_at + interval '24 hours'
    ELSE greatest(least(p_accepted_at + interval '24 hours', p_departure - interval '3 hours'),
                  least(p_accepted_at + interval '1 hour', p_departure)) END;
$$;

-- 3. Acceptation : on fixe l'échéance
CREATE OR REPLACE FUNCTION public.accept_carpool_request(p_request_id uuid)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE r public.carpool_requests%ROWTYPE; o public.carpool_offers%ROWTYPE; v_departure timestamptz;
BEGIN
  SELECT * INTO r FROM public.carpool_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Demande introuvable'; END IF;
  SELECT * INTO o FROM public.carpool_offers WHERE id=r.offer_id FOR UPDATE;
  IF o.driver_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Seul le conducteur peut accepter'; END IF;
  IF r.status<>'pending' OR o.status<>'open' OR o.seats_left<1 THEN RAISE EXCEPTION 'Demande ou offre indisponible'; END IF;
  SELECT coalesce(o.departure_time,e.date_debut) INTO v_departure FROM public.events e WHERE e.id=r.event_id;
  v_departure := coalesce(v_departure,o.departure_time);
  IF v_departure IS NOT NULL AND v_departure<=now() THEN RAISE EXCEPTION 'Le départ est déjà passé'; END IF;
  UPDATE public.carpool_offers SET seats_left=seats_left-1,
    status=CASE WHEN seats_left-1<=0 THEN 'full' ELSE 'open' END WHERE id=o.id;
  UPDATE public.carpool_requests SET status='accepted',passenger_confirmed_at=NULL,accepted_at=now(),
    confirm_deadline=public.carpool_confirm_deadline(now(),v_departure),reminder_sent_at=NULL WHERE id=r.id;
END; $function$;

-- 4. Confirmation : refusée clairement après l'échéance
CREATE OR REPLACE FUNCTION public.passenger_carpool_action(p_request_id uuid, p_action text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE r public.carpool_requests%ROWTYPE; o public.carpool_offers%ROWTYPE;
BEGIN
  IF p_action NOT IN ('confirm','withdraw') THEN RAISE EXCEPTION 'Action inconnue'; END IF;
  SELECT * INTO r FROM public.carpool_requests WHERE id=p_request_id FOR UPDATE;
  IF NOT FOUND OR r.passenger_id IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'Demande introuvable ou non autorisée'; END IF;
  SELECT * INTO o FROM public.carpool_offers WHERE id=r.offer_id FOR UPDATE;
  IF p_action='confirm' THEN
    IF r.status<>'accepted' THEN RAISE EXCEPTION 'Cette demande ne peut plus être confirmée'; END IF;
    IF now()>coalesce(r.confirm_deadline,r.accepted_at+interval '24 hours') THEN
      RAISE EXCEPTION 'Le délai de confirmation est dépassé, la place a été libérée';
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

-- 5. Rappel puis expiration (lancé par pg_cron)
CREATE OR REPLACE FUNCTION public.expire_unconfirmed_carpool_requests()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
DECLARE n integer; rr record;
BEGIN
  -- Rappel 4 h avant l'échéance, si le passager a eu au moins 6 h en tout
  FOR rr IN SELECT r.id,r.passenger_id,r.event_id,r.confirm_deadline FROM public.carpool_requests r
    WHERE r.status='accepted' AND r.reminder_sent_at IS NULL AND r.confirm_deadline IS NOT NULL
      AND now()>=r.confirm_deadline-interval '4 hours' AND now()<r.confirm_deadline
      AND r.confirm_deadline-r.accepted_at>=interval '6 hours'
    FOR UPDATE SKIP LOCKED LOOP
    UPDATE public.carpool_requests SET reminder_sent_at=now() WHERE id=rr.id;
    PERFORM public._insert_member_notification(rr.passenger_id,'carpool_confirm_reminder',jsonb_build_object(
      'request_id',rr.id,'event_id',rr.event_id,'deadline',rr.confirm_deadline,
      'message','Pense à confirmer ta place de covoiturage avant le '||to_char(rr.confirm_deadline AT TIME ZONE 'Europe/Paris','DD/MM à HH24"h"MI')||', sinon elle sera libérée.'));
  END LOOP;

  -- Expiration : statut 'expired', place rendue (le trigger notifie les deux membres)
  WITH expired AS (
    UPDATE public.carpool_requests r SET status='expired'
    WHERE r.status='accepted' AND coalesce(r.confirm_deadline,coalesce(r.accepted_at,r.created_at)+interval '24 hours')<=now()
    RETURNING r.id,r.offer_id
  ), released AS (
    UPDATE public.carpool_offers o SET seats_left=least(o.seats_total,o.seats_left+x.n),status='open'
    FROM (SELECT offer_id,count(*)::integer n FROM expired GROUP BY offer_id) x
    WHERE o.id=x.offer_id AND o.status<>'cancelled' RETURNING o.id
  ) SELECT count(*) INTO n FROM expired;
  RETURN coalesce(n,0);
END; $function$;

-- 6. Notifications : messages propres pour l'expiration
--    (reprend notify_carpool_change à l'identique, avec un cas 'expired' en plus)
CREATE OR REPLACE FUNCTION public.notify_carpool_change()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $function$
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
        PERFORM public._insert_member_notification(NEW.passenger_id,'carpool_'||NEW.status,jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'deadline',NEW.confirm_deadline,'message',CASE WHEN NEW.status='accepted' THEN 'Ta demande de covoiturage a été acceptée. Confirme ta place avant le '||coalesce(to_char(NEW.confirm_deadline AT TIME ZONE 'Europe/Paris','DD/MM à HH24"h"MI'),'délai indiqué')||'.' ELSE 'Ta demande de covoiturage a été refusée.' END));
      ELSIF NEW.status='confirmed' THEN
        PERFORM public._insert_member_notification(v_driver,'carpool_passenger_confirmed',jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message','Un passager a confirmé sa place.'));
      ELSIF NEW.status IN ('cancelled','withdrawn') THEN
        PERFORM public._insert_member_notification(v_driver,'carpool_passenger_withdrew',jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message','Un passager a annulé sa demande de covoiturage.'));
      ELSIF NEW.status='expired' THEN
        PERFORM public._insert_member_notification(NEW.passenger_id,'carpool_expired',jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message','Tu n''as pas confirmé ta place à temps pour '||coalesce(v_title,'la soirée')||' : elle a été libérée.'));
        PERFORM public._insert_member_notification(v_driver,'carpool_seat_released',jsonb_build_object('request_id',NEW.id,'event_id',NEW.event_id,'message','Un passager n''a pas confirmé à temps : la place est de nouveau disponible.'));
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

-- 7. Demandes déjà acceptées : on leur donne une échéance
UPDATE public.carpool_requests r SET confirm_deadline=public.carpool_confirm_deadline(coalesce(r.accepted_at,r.created_at),coalesce(o.departure_time,e.date_debut))
FROM public.carpool_offers o LEFT JOIN public.events e ON e.id=o.event_id
WHERE o.id=r.offer_id AND r.status='accepted' AND r.confirm_deadline IS NULL;

-- 8. Planification toutes les 15 minutes
SELECT cron.schedule('carpool-confirm-deadline','*/15 * * * *',$$ select public.expire_unconfirmed_carpool_requests(); $$);
