-- Les Teufeurs · mail de bienvenue à chaque inscription.
-- Une notification « welcome » est créée pour le nouveau profil : elle apparaît dans la cloche
-- et passe par la file e-mail habituelle (notifications_enqueue_email → send-email-queue → Brevo).
-- Seuls les nouveaux comptes sont concernés : les membres existants ne reçoivent rien.

create or replace function public.notify_welcome_new_profile()
returns trigger language plpgsql security definer set search_path = '' as $function$
BEGIN
  IF NEW.statut IS DISTINCT FROM 'VALIDE' THEN RETURN NEW; END IF;
  PERFORM public._insert_member_notification(NEW.id,'welcome',jsonb_build_object(
    'prenom',NEW.prenom,
    'message','Bienvenue chez Les Teufeurs ! Ton compte est prêt : l’agenda des teufs t’attend.'));
  RETURN NEW;
END; $function$;

revoke all on function public.notify_welcome_new_profile() from public, anon, authenticated;

drop trigger if exists profiles_welcome_notification on public.profiles;
create trigger profiles_welcome_notification after insert on public.profiles
for each row execute function public.notify_welcome_new_profile();
