-- Les Teufeurs · une seule notification par import d'événements (appliqué le 22/12/2026)
-- Un import = un seul INSERT de plusieurs lignes : on passe d'un trigger par ligne
-- à un trigger par instruction, qui compte les événements VALIDE ajoutés.

CREATE OR REPLACE FUNCTION public.notify_new_valid_events_batch()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
DECLARE
  v_count int; v_titles text[]; v_ids jsonb; v_first record; v_payload jsonb; v_type text; v_list text;
  recipient record;
BEGIN
  SELECT count(*), array_agg(coalesce(nullif(btrim(titre),''),'Sans titre') ORDER BY date_debut NULLS LAST),
         jsonb_agg(id ORDER BY date_debut NULLS LAST)
    INTO v_count, v_titles, v_ids
    FROM new_rows WHERE statut='VALIDE';
  IF coalesce(v_count,0)=0 THEN RETURN NULL; END IF;

  IF v_count=1 THEN
    SELECT id,titre,date_debut,ville INTO v_first FROM new_rows WHERE statut='VALIDE' LIMIT 1;
    v_type:='new_event';
    v_payload:=jsonb_build_object('event_id',v_first.id,'title',v_first.titre,'date_debut',v_first.date_debut,
      'ville',v_first.ville,'message','Nouvel événement : '||v_first.titre);
  ELSE
    v_type:='new_events';
    v_list:=array_to_string(v_titles[1:3],', ')
      ||CASE WHEN v_count>3 THEN ' et '||(v_count-3)||CASE WHEN v_count-3=1 THEN ' autre' ELSE ' autres' END ELSE '' END;
    v_payload:=jsonb_build_object('count',v_count,'event_ids',v_ids,'titles',to_jsonb(v_titles[1:10]),
      'title',v_count||' nouvelles teufs',
      'message',v_count||' nouvelles teufs ont été ajoutées : '||v_list||'.');
  END IF;

  FOR recipient IN SELECT p.id FROM public.profiles p WHERE p.statut='VALIDE' LOOP
    PERFORM public._insert_member_notification(recipient.id,v_type,v_payload);
  END LOOP;
  RETURN NULL;
END; $$;

REVOKE ALL ON FUNCTION public.notify_new_valid_events_batch() FROM PUBLIC, anon, authenticated;

-- L'ancien trigger par ligne ne garde que le passage d'un événement existant à VALIDE
DROP TRIGGER IF EXISTS events_notify_new_valid ON public.events;
CREATE TRIGGER events_notify_new_valid
  AFTER UPDATE OF statut ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.notify_new_valid_event();

DROP TRIGGER IF EXISTS events_notify_new_valid_batch ON public.events;
CREATE TRIGGER events_notify_new_valid_batch
  AFTER INSERT ON public.events
  REFERENCING NEW TABLE AS new_rows
  FOR EACH STATEMENT EXECUTE FUNCTION public.notify_new_valid_events_batch();
