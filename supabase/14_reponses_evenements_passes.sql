-- Les Teufeurs · répondre ou changer sa réponse à un événement passé (appliqué le 22/12/2026)
-- L'archivage ne recopiait pas l'e-mail du membre dans archive_participations.
-- L'app et les règles RLS retrouvent une réponse par l'e-mail : la ligne archivée
-- restait introuvable, l'app tentait d'en créer une seconde et Postgres refusait
-- (duplicate key ... "archive_participations_pkey").

-- 1. L'archivage recopie désormais l'e-mail.
CREATE OR REPLACE FUNCTION public.archive_past_events()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
declare
  n integer;
begin
  -- 1. événements terminés
  create temp table _to_archive on commit drop as
  select id from events
  where coalesce(date_fin, date_debut + interval '1 day') < now();

  -- 2. copier les événements
  insert into archive_events (
    legacy_id, titre, date_debut, date_fin, ville, lieu, artistes, prix,
    url_officielle, source, description, statut, calendar_event_id,
    created_at, updated_at, image_url, google_maps_url, vibe
  )
  select
    e.id::text, e.titre, e.date_debut, e.date_fin, e.ville, e.lieu, e.artistes, e.prix,
    e.url_officielle, e.source, e.description, e.statut, e.calendar_event_id,
    e.created_at, e.updated_at, e.image_url, e.google_maps_url, e.vibe
  from events e
  where e.id in (select id from _to_archive)
  on conflict (legacy_id) do nothing;

  -- 3. copier les participations (avec l'e-mail, indispensable pour modifier sa réponse)
  insert into archive_participations (archive_event_id, user_id, email, statut, updated_at)
  select ae.id, p.user_id, lower(coalesce(p.email, pr.email)), p.statut, p.updated_at
  from participations p
  join archive_events ae on ae.legacy_id = p.event_id::text
  left join profiles pr on pr.id = p.user_id
  where p.event_id in (select id from _to_archive)
  on conflict do nothing;

  -- 3bis. copier les liens artistes
  insert into archive_event_artists (event_id, artist_id, ordre)
  select ae.id, ea.artist_id, ea.ordre
  from event_artists ea
  join archive_events ae on ae.legacy_id = ea.event_id::text
  where ea.event_id in (select id from _to_archive)
  on conflict (event_id, artist_id) do nothing;

  -- 4. nettoyer les tables actives
  delete from participations where event_id in (select id from _to_archive);
  delete from events where id in (select id from _to_archive);

  get diagnostics n = row_count;
  return n;
end;
$function$;

-- 2. Compléter l'e-mail des réponses déjà archivées (statuts et dates inchangés).
UPDATE public.archive_participations a
   SET email = lower(p.email)
  FROM public.profiles p
 WHERE p.id = a.user_id AND a.email IS NULL AND p.email IS NOT NULL;
