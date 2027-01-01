-- Les Teufeurs · classement « artistes » aligné sur « Mes artistes vus » (Mon espace)
-- Avant : le score passait par event_artists / archive_event_artists, remplies par
-- parse_artistes(), qui ne coupe les line-ups qu'aux retours à la ligne. Sur un
-- line-up séparé par « ; », seul le premier artiste comptait.
-- Maintenant : même lecture du texte du line-up et même règle de fin de soirée que l'app
-- (parseArtists / normalizeArtistKey dans src/App.jsx). Aucune donnée modifiée.
create or replace function public.get_leaderboard_artists(p_marches integer default 3)
returns table(user_id uuid, prenom text, photo_url text, score bigint, rang bigint)
language sql
stable security definer
set search_path to 'public'
as $function$
  with soirees as (
    select p.user_id, e.artistes
    from participations p
    join events e on e.id = p.event_id
    where p.statut = 'VIENT' and coalesce(e.date_fin, e.date_debut) < now()
    union all
    select ap.user_id, ae.artistes
    from archive_participations ap
    join archive_events ae on ae.id = ap.archive_event_id
    where ap.statut = 'VIENT' and coalesce(ae.date_fin, ae.date_debut) < now()
  ),
  vus as (
    select s.user_id,
           regexp_replace(lower(regexp_replace(normalize(n.nom, NFKD),
             '[\u0300-\u036f\u200b-\u200d\ufeff]', '', 'g')), '[^[:alnum:]]', '', 'g') as cle
    from soirees s
    cross join lateral regexp_split_to_table(
      -- le lien après « | » devient une séparation
      regexp_replace(coalesce(s.artistes, ''), '\|\s*https?://[^\s|,;]+', E'\n', 'gi'),
      '[\r\n,;·•]+|\s+/\s+') as n(nom)
    where n.nom !~* '^\s*(https?://|(null|undefined|n/a)\s*$)'
  ),
  scores as (
    select v.user_id, count(distinct v.cle) as score
    from vus v
    where v.cle <> ''
    group by v.user_id
  ),
  classes as (
    select s.user_id, pr.prenom, pr.photo_url, s.score,
           dense_rank() over (order by s.score desc) as rang
    from scores s
    join profiles pr on pr.id = s.user_id
    where pr.show_in_leaderboard
      and pr.statut is distinct from 'inactif'
  )
  select c.user_id, c.prenom, c.photo_url, c.score, c.rang
  from classes c
  where is_valid_member() and c.rang <= p_marches
  order by c.rang, c.prenom;
$function$;
