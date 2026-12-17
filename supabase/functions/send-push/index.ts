import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.57.0';

const corsHeaders = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'POST requis.' }, 405);
  const hookSecret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!hookSecret || req.headers.get('x-webhook-secret') !== hookSecret) return json({ error: 'Non autorisé.' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const vapidPublic = Deno.env.get('VAPID_PUBLIC_KEY');
  const vapidPrivate = Deno.env.get('VAPID_PRIVATE_KEY');
  const vapidSubject = Deno.env.get('VAPID_SUBJECT');
  if (!supabaseUrl || !serviceRoleKey || !vapidPublic || !vapidPrivate || !vapidSubject) return json({ error: 'Configuration serveur incomplète.' }, 500);

  let record: Record<string, unknown>;
  try {
    const body = await req.json();
    const candidate = body?.record ?? body?.data?.record;
    if (!candidate || typeof candidate !== 'object') return json({ error: 'Record notification manquant.' }, 400);
    record = candidate as Record<string, unknown>;
  } catch { return json({ error: 'Corps JSON invalide.' }, 400); }
  const userId = typeof record?.user_id === 'string' ? record.user_id : '';
  const notificationId = typeof record?.id === 'string' ? record.id : '';
  if (!userId || !notificationId) return json({ error: 'Record notification incomplet.' }, 400);

  try {
    const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const [{ data: profile, error: profileError }, { data: notification, error: notificationError }, { data: subscriptions, error: subscriptionsError }] = await Promise.all([
      supabase.from('profiles').select('notif_push,statut').eq('id', userId).maybeSingle(),
      supabase.from('notifications').select('id,type,payload,user_id').eq('id', notificationId).eq('user_id', userId).maybeSingle(),
      supabase.from('push_subscriptions').select('id,endpoint,p256dh,auth').eq('user_id', userId)
    ]);
    if (profileError || notificationError || subscriptionsError) throw profileError || notificationError || subscriptionsError;
    if (!notification || notification.user_id !== userId) return json({ error: 'Notification destinataire introuvable.' }, 404);
    if (!profile || profile.statut !== 'VALIDE' || profile.notif_push === false) return json({ ok: true, skipped: 'push_disabled_or_inactive' });
    if (!subscriptions?.length) return json({ ok: true, sent: 0, expired: 0 });

    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
    const payload = notification.payload && typeof notification.payload === 'object' ? notification.payload as Record<string, unknown> : {};
    const message = typeof payload.message === 'string' ? payload.message : (typeof payload.title === 'string' ? payload.title : `Vous avez une notification : ${String(notification.type || 'information')}`);
    const pushPayload = JSON.stringify({ title: 'Les Teufeurs', body: message.slice(0, 240), url: '/', tag: `notification-${notification.id}` });
    let sent = 0, expired = 0, failed = 0;
    await Promise.all(subscriptions.map(async sub => {
      try {
        await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, pushPayload);
        sent++;
      } catch (error) {
        const status = Number((error as { statusCode?: number })?.statusCode || 0);
        if (status === 404 || status === 410) {
          const { error: deleteError } = await supabase.from('push_subscriptions').delete().eq('id', sub.id);
          if (deleteError) { console.error('Impossible de supprimer un abonnement expiré', sub.id, deleteError.message); failed++; }
          else expired++;
        } else {
          failed++;
          console.error('Échec d’envoi push', { subscriptionId: sub.id, status, message: String((error as Error)?.message || error) });
        }
      }
    }));
    return json({ ok: failed === 0, sent, expired, failed });
  } catch (error) {
    console.error('send-push failed', error);
    return json({ error: 'Erreur interne pendant le traitement push.' }, 500);
  }
});
