-- Les Teufeurs · pop-up « nouveaux badges »
-- Liste des badges déjà annoncés à chaque membre, pour ne les fêter qu'une fois,
-- quel que soit l'appareil. Vide au départ : à sa prochaine connexion, chacun
-- découvre en une seule pop-up les badges qu'il a déjà gagnés.
-- Droits : règles RLS existantes de profiles (chacun lit et modifie sa propre ligne).
alter table public.profiles
  add column if not exists badges_vus text[] not null default '{}';
