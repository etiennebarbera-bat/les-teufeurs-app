-- Les Teufeurs · envoi de la file e-mail vers Brevo toutes les 2 minutes (appliqué le 17/12/2026)
CREATE EXTENSION IF NOT EXISTS pg_net;

ALTER TABLE public.notification_email_queue ADD COLUMN IF NOT EXISTS claimed_at timestamptz;

-- Les 7 e-mails de test du 15-16/12 ne partiront jamais
UPDATE public.notification_email_queue SET attempts=99, last_error='test supprimé (17/12/2026)' WHERE id BETWEEN 1 AND 7 AND sent_at IS NULL;

-- Secret partagé entre pg_cron et la fonction, généré et gardé dans le coffre (vault)
SELECT vault.create_secret(encode(extensions.gen_random_bytes(32),'hex'),'email_cron_secret','Appel de send-email-queue par pg_cron')
WHERE NOT EXISTS (SELECT 1 FROM vault.secrets WHERE name='email_cron_secret');

CREATE OR REPLACE FUNCTION public.check_email_cron_secret(p_secret text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  SELECT coalesce(p_secret<>'' AND p_secret=(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='email_cron_secret'),false);
$$;

-- Réserve jusqu'à p_limit e-mails (5 essais max, réservation reprise après 10 min)
CREATE OR REPLACE FUNCTION public.claim_notification_emails(p_limit integer DEFAULT 40)
RETURNS TABLE(id bigint, notification_id uuid, recipient_email text, payload jsonb, type text)
LANGUAGE sql SECURITY DEFINER SET search_path TO '' AS $$
  WITH c AS (
    SELECT q.id FROM public.notification_email_queue q
    WHERE q.sent_at IS NULL AND q.attempts<5 AND (q.claimed_at IS NULL OR q.claimed_at<now()-interval '10 minutes')
    ORDER BY q.id LIMIT p_limit FOR UPDATE SKIP LOCKED
  ), u AS (
    UPDATE public.notification_email_queue q SET claimed_at=now(),attempts=q.attempts+1
    FROM c WHERE q.id=c.id RETURNING q.id,q.notification_id,q.recipient_email,q.payload
  )
  SELECT u.id,u.notification_id,u.recipient_email,u.payload,n.type FROM u LEFT JOIN public.notifications n ON n.id=u.notification_id ORDER BY u.id;
$$;

REVOKE ALL ON FUNCTION public.check_email_cron_secret(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.claim_notification_emails(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.check_email_cron_secret(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.claim_notification_emails(integer) TO service_role;

SELECT cron.schedule('send-notification-emails','*/2 * * * *',$cron$
  SELECT net.http_post(
    url:='https://xnmcgarjeotjpvtugbsq.supabase.co/functions/v1/send-email-queue',
    headers:=jsonb_build_object('Content-Type','application/json',
      'x-cron-secret',(SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='email_cron_secret')),
    body:='{}'::jsonb, timeout_milliseconds:=55000)
  WHERE EXISTS (SELECT 1 FROM public.notification_email_queue WHERE sent_at IS NULL AND attempts<5);
$cron$);
