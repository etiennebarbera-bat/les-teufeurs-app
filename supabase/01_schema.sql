-- Les Teufeurs — schéma Supabase (PostgreSQL)
-- À exécuter en une fois dans Supabase SQL Editor. Les imports historiques sont à faire
-- après création des utilisateurs auth.users et à l'aide des notes 02_import_notes.txt.
begin;

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text unique,
  prenom text,
  nom text,
  role text not null default 'membre' check (role in ('membre','admin')),
  statut text not null default 'EN ATTENTE' check (statut in ('EN ATTENTE','VALIDE','REFUSE')),
  photo_url text,
  birthday_ddmm text,
  created_at timestamptz not null default now()
);

-- Importable identifiants historiques conservés comme legacy_id; l'id relationnel est un UUID.
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  titre text not null,
  date_debut timestamptz,
  date_fin timestamptz,
  ville text,
  lieu text,
  artistes text,
  prix text,
  url_officielle text,
  source text,
  description text,
  statut text not null default 'VALIDE',
  calendar_event_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  image_url text,
  google_maps_url text,
  vibe text
);

create table if not exists public.archive_events (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  titre text not null,
  date_debut timestamptz,
  date_fin timestamptz,
  ville text,
  lieu text,
  artistes text,
  prix text,
  url_officielle text,
  source text,
  description text,
  statut text not null default 'VALIDE',
  calendar_event_id text,
  created_at timestamptz,
  updated_at timestamptz,
  image_url text,
  google_maps_url text,
  vibe text
);

create table if not exists public.participations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  statut text not null check (statut in ('VIENT','NE_VIENT_PAS','INTERESSE')),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

create table if not exists public.suggestions (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  user_id uuid references public.profiles(id) on delete set null,
  titre text not null,
  url text,
  date_debut timestamptz,
  ville text,
  lieu text,
  artistes text,
  prix text,
  type text,
  commentaire text,
  statut text default 'EN ATTENTE',
  created_at timestamptz not null default now(),
  event_id uuid references public.events(id) on delete set null
);

create table if not exists public.archive_suggestions (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  user_id uuid references public.profiles(id) on delete set null,
  titre text not null,
  url text,
  date_debut timestamptz,
  ville text,
  lieu text,
  artistes text,
  prix text,
  type text,
  commentaire text,
  statut text,
  created_at timestamptz,
  event_id uuid references public.events(id) on delete set null,
  archived_at timestamptz,
  archive_reason text
);

create table if not exists public.dj_sets (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  owner_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  artist text,
  vibe text,
  image_url text,
  dj_teufeur_id uuid
);

create table if not exists public.dj_teufeur (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  owner_id uuid references public.profiles(id) on delete set null,
  name text not null,
  styles text,
  description text,
  contact text,
  image_url text,
  links text,
  statut text not null default 'EN ATTENTE',
  created_at timestamptz not null default now(),
  updated_at timestamptz,
  approved_at timestamptz
);

create table if not exists public.dj_vibes (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  vibe text not null unique,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.artist_photos (
  id uuid primary key default gen_random_uuid(),
  legacy_id text unique,
  artist_key text not null unique,
  artist_name text,
  updated_at timestamptz,
  photo_url text
);

-- Références DJ_SET -> DJ_TEUFEUR ajoutées après création des deux tables.
-- Les créations IF NOT EXISTS assurent la relance; ajout FK tolérant si déjà présente.
do $$ begin
  if not exists (select 1 from pg_constraint where conname='dj_sets_dj_teufeur_id_fkey' and conrelid='public.dj_sets'::regclass) then
    alter table public.dj_sets add constraint dj_sets_dj_teufeur_id_fkey
      foreign key (dj_teufeur_id) references public.dj_teufeur(id) on delete set null;
  end if;
end $$;

-- Vibes réelles du référentiel DJ_VIBES du classeur.
insert into public.dj_vibes (legacy_id, vibe)
values ('VIBE1','Raw Techno'), ('VIBE2','Hardgroove')
on conflict (vibe) do nothing;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'admin' and p.statut = 'VALIDE');
$$;
create or replace function public.is_valid_member()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.statut = 'VALIDE');
$$;
revoke all on function public.is_admin() from public;
revoke all on function public.is_valid_member() from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_valid_member() to authenticated;

create or replace function public.handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, prenom, nom, role, statut)
  values (
    new.id,
    new.email,
    nullif(new.raw_user_meta_data ->> 'prenom',''),
    nullif(new.raw_user_meta_data ->> 'nom',''),
    case when lower(coalesce(new.email,'')) = 'etienne.barbera@gmail.com' then 'admin' else 'membre' end,
    case when lower(coalesce(new.email,'')) = 'etienne.barbera@gmail.com' then 'VALIDE' else 'EN ATTENTE' end
  )
  on conflict (id) do update set
    email = excluded.email,
    role = case when lower(coalesce(new.email,'')) = 'etienne.barbera@gmail.com' then 'admin' else public.profiles.role end,
    statut = case when lower(coalesce(new.email,'')) = 'etienne.barbera@gmail.com' then 'VALIDE' else public.profiles.statut end;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.handle_new_auth_user();

-- RLS : toutes les tables métier protégées.
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.archive_events enable row level security;
alter table public.participations enable row level security;
alter table public.suggestions enable row level security;
alter table public.archive_suggestions enable row level security;
alter table public.dj_sets enable row level security;
alter table public.dj_teufeur enable row level security;
alter table public.dj_vibes enable row level security;
alter table public.artist_photos enable row level security;

drop policy if exists profiles_select_self_or_valid on public.profiles;
create policy profiles_select_self_or_valid on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_admin());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated
using (id = (select auth.uid()) or public.is_admin()) with check (id = (select auth.uid()) or public.is_admin());

-- Limiter les colonnes personnelles accessibles aux membres: prenom/photo_url uniquement chez autrui.
revoke all on public.profiles from anon, authenticated;
grant select (id, prenom, photo_url, email, nom, role, statut, birthday_ddmm, created_at) on public.profiles to authenticated;
grant update (prenom, nom, photo_url, birthday_ddmm) on public.profiles to authenticated;
grant update (role, statut) on public.profiles to authenticated;

-- Annuaire minimal visible aux membres valides; les champs sensibles restent propres à
-- l'utilisateur concerné et à l'administrateur via la table profiles.
create or replace view public.profiles_directory as
  select id, prenom, photo_url from public.profiles where public.is_valid_member();
grant select on public.profiles_directory to authenticated;

-- Les droits de colonnes ne sont pas conditionnels aux policies: garde-fou pour réserver
-- role/statut aux administrateurs malgré l'autorisation de mise à jour propre au profil.
create or replace function public.guard_profile_privilege_changes()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (new.role is distinct from old.role or new.statut is distinct from old.statut)
     and not public.is_admin() then
    raise exception 'Seul un administrateur peut modifier role ou statut';
  end if;
  return new;
end;
$$;
drop trigger if exists profiles_guard_privilege_changes on public.profiles;
create trigger profiles_guard_privilege_changes before update on public.profiles
for each row execute function public.guard_profile_privilege_changes();

-- Autorisations SQL générales; RLS détermine les lignes consultables/modifiables.
grant select, insert, update, delete on public.events, public.archive_events,
  public.participations, public.suggestions, public.archive_suggestions,
  public.dj_sets, public.dj_teufeur, public.dj_vibes, public.artist_photos to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- Events: lecture membres valides; écriture admin uniquement.
drop policy if exists events_read_valid on public.events;
create policy events_read_valid on public.events for select to authenticated using (public.is_valid_member());
drop policy if exists events_admin_all on public.events;
create policy events_admin_all on public.events for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists archive_events_read_valid on public.archive_events;
create policy archive_events_read_valid on public.archive_events for select to authenticated using (public.is_valid_member());
drop policy if exists archive_events_admin_all on public.archive_events;
create policy archive_events_admin_all on public.archive_events for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Participations: membres valides lisent; chacun gère les siennes; admin peut tout gérer.
drop policy if exists participations_read_valid on public.participations;
create policy participations_read_valid on public.participations for select to authenticated using (public.is_valid_member());
drop policy if exists participations_insert_own on public.participations;
create policy participations_insert_own on public.participations for insert to authenticated with check (user_id = (select auth.uid()) and public.is_valid_member());
drop policy if exists participations_update_own on public.participations;
create policy participations_update_own on public.participations for update to authenticated using (user_id = (select auth.uid()) and public.is_valid_member()) with check (user_id = (select auth.uid()) and public.is_valid_member());
drop policy if exists participations_delete_own on public.participations;
create policy participations_delete_own on public.participations for delete to authenticated using (user_id = (select auth.uid()) and public.is_valid_member());
drop policy if exists participations_admin_all on public.participations;
create policy participations_admin_all on public.participations for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Suggestions: auteur gère les siennes; l’administration modère toutes les suggestions.
drop policy if exists suggestions_read_own_or_admin on public.suggestions;
create policy suggestions_read_own_or_admin on public.suggestions for select to authenticated using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists suggestions_insert_own on public.suggestions;
create policy suggestions_insert_own on public.suggestions for insert to authenticated with check (user_id = (select auth.uid()) and public.is_valid_member());
drop policy if exists suggestions_update_own on public.suggestions;
create policy suggestions_update_own on public.suggestions for update to authenticated using (user_id = (select auth.uid()) or public.is_admin()) with check (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists suggestions_delete_own on public.suggestions;
create policy suggestions_delete_own on public.suggestions for delete to authenticated using (user_id = (select auth.uid()) or public.is_admin());
drop policy if exists archive_suggestions_admin_all on public.archive_suggestions;
create policy archive_suggestions_admin_all on public.archive_suggestions for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists archive_suggestions_read_valid on public.archive_suggestions;
create policy archive_suggestions_read_valid on public.archive_suggestions for select to authenticated using (public.is_valid_member());

-- Sets DJ: lecture générale aux membres validés; gestion par leur propriétaire ou admin.
drop policy if exists dj_sets_read_valid on public.dj_sets;
create policy dj_sets_read_valid on public.dj_sets for select to authenticated using (public.is_valid_member());
drop policy if exists dj_sets_insert_own on public.dj_sets;
create policy dj_sets_insert_own on public.dj_sets for insert to authenticated with check (owner_id = (select auth.uid()) and public.is_valid_member());
drop policy if exists dj_sets_update_own on public.dj_sets;
create policy dj_sets_update_own on public.dj_sets for update to authenticated using (owner_id = (select auth.uid()) or public.is_admin()) with check (owner_id = (select auth.uid()) or public.is_admin());
drop policy if exists dj_sets_delete_own on public.dj_sets;
create policy dj_sets_delete_own on public.dj_sets for delete to authenticated using (owner_id = (select auth.uid()) or public.is_admin());
drop policy if exists dj_teufeur_read_valid on public.dj_teufeur;
create policy dj_teufeur_read_valid on public.dj_teufeur for select to authenticated using (public.is_valid_member());
drop policy if exists dj_teufeur_admin_all on public.dj_teufeur;
create policy dj_teufeur_admin_all on public.dj_teufeur for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists dj_vibes_read_valid on public.dj_vibes;
create policy dj_vibes_read_valid on public.dj_vibes for select to authenticated using (public.is_valid_member());
drop policy if exists dj_vibes_admin_all on public.dj_vibes;
create policy dj_vibes_admin_all on public.dj_vibes for all to authenticated using (public.is_admin()) with check (public.is_admin());
drop policy if exists artist_photos_read_valid on public.artist_photos;
create policy artist_photos_read_valid on public.artist_photos for select to authenticated using (public.is_valid_member());
drop policy if exists artist_photos_admin_all on public.artist_photos;
create policy artist_photos_admin_all on public.artist_photos for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Bucket images: public en lecture, upload et suppression réservés aux membres validés.
insert into storage.buckets (id, name, public)
values ('images', 'images', true)
on conflict (id) do update set public = excluded.public;
drop policy if exists images_public_read on storage.objects;
create policy images_public_read on storage.objects for select to public
using (bucket_id = 'images');
drop policy if exists images_valid_member_upload on storage.objects;
create policy images_valid_member_upload on storage.objects for insert to authenticated
with check (bucket_id = 'images' and public.is_valid_member());
-- Selon la version du schéma Storage, le propriétaire est exposé par owner (UUID)
-- ou owner_id (texte). Comparaison uniforme en texte, sans supposer un type fixe.
-- On exige une colonne propriétaire plutôt que de déduire la propriété du chemin du fichier.
do $$
declare
  owner_predicate text;
begin
  select string_agg(format('%I::text = (select auth.uid())::text', column_name), ' or ')
    into owner_predicate
  from information_schema.columns
  where table_schema = 'storage' and table_name = 'objects'
    and column_name in ('owner', 'owner_id');

  if owner_predicate is null then
    raise exception 'storage.objects doit exposer owner ou owner_id pour les policies de propriété';
  end if;

  execute 'drop policy if exists images_owner_or_admin_update on storage.objects';
  execute format(
    'create policy images_owner_or_admin_update on storage.objects for update to authenticated using (bucket_id = ''images'' and (%s or public.is_admin())) with check (bucket_id = ''images'' and (%s or public.is_admin()))',
    owner_predicate, owner_predicate);

  execute 'drop policy if exists images_owner_or_admin_delete on storage.objects';
  execute format(
    'create policy images_owner_or_admin_delete on storage.objects for delete to authenticated using (bucket_id = ''images'' and (%s or public.is_admin()))',
    owner_predicate);
end $$;

commit;
