-- Les Teufeurs — appeler send-push à chaque nouvelle notification
-- Appliqué en production le 17/12/2026. À exécuter après 02_covoiturage_notifications_push.sql.
begin;

-- 1. Extension pour les appels HTTP depuis Postgres
create extension if not exists pg_net with schema extensions;

-- 2. Secrets dans Vault (à créer à la main, jamais dans le dépôt)
--    push_webhook_secret : même valeur que le secret Edge PUSH_WEBHOOK_SECRET
--    supabase_anon_key   : clé anon, exigée car send-push a verify_jwt = true
-- select vault.create_secret('<valeur>', 'push_webhook_secret');
-- select vault.create_secret('<clé anon>', 'supabase_anon_key');

-- 3. Fonction du déclencheur (ne bloque jamais l'insertion de la notification)
create or replace function public.notify_send_push()
returns trigger language plpgsql security definer set search_path to '' as $function$
declare
  v_secret text;
  v_anon text;
begin
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  select decrypted_secret into v_anon from vault.decrypted_secrets where name = 'supabase_anon_key';
  if v_secret is null or v_anon is null then
    return new;
  end if;
  perform net.http_post(
    url := 'https://xnmcgarjeotjpvtugbsq.supabase.co/functions/v1/send-push',
    headers := jsonb_build_object('Content-Type','application/json','Authorization','Bearer ' || v_anon,'x-webhook-secret', v_secret),
    body := jsonb_build_object('record', jsonb_build_object('id', new.id, 'user_id', new.user_id))
  );
  return new;
exception when others then
  raise warning 'notify_send_push: %', sqlerrm;
  return new;
end;
$function$;

revoke all on function public.notify_send_push() from public, anon, authenticated;

-- 4. Déclencheur
drop trigger if exists notifications_send_push on public.notifications;
create trigger notifications_send_push
after insert on public.notifications
for each row execute function public.notify_send_push();

commit;
