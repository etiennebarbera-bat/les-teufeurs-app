// Les Teufeurs · envoi de la file notification_email_queue via l'API Brevo.
// Appelée toutes les 2 minutes par pg_cron (pg_net), avec l'en-tête x-cron-secret.
// Secrets Supabase requis : BREVO_API_KEY, BREVO_SENDER_EMAIL. Optionnels : BREVO_SENDER_NAME, APP_URL.
import { createClient } from 'npm:@supabase/supabase-js@2.57.0';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const SUBJECTS: Record<string, string> = {
  carpool_request: 'Nouvelle demande de covoiturage',
  carpool_accepted: 'Ta demande de covoiturage est acceptée : confirme ta place',
  carpool_declined: 'Ta demande de covoiturage a été refusée',
  carpool_passenger_confirmed: 'Un passager a confirmé sa place',
  carpool_passenger_withdrew: 'Un passager s’est désisté',
  carpool_request_cancelled: 'Une demande de covoiturage a été supprimée',
  carpool_offer_cancelled: 'Le conducteur a annulé son covoiturage',
  carpool_confirm_reminder: 'Rappel : confirme ta place de covoiturage',
  carpool_expired: 'Ta place de covoiturage a été libérée',
  carpool_seat_released: 'Une place de ton covoiturage est de nouveau libre',
  new_event: 'Nouvel événement sur Les Teufeurs',
};

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return json({ error: 'POST requis.' }, 405);
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const apiKey = Deno.env.get('BREVO_API_KEY');
  const senderEmail = Deno.env.get('BREVO_SENDER_EMAIL');
  const senderName = Deno.env.get('BREVO_SENDER_NAME') || 'Les Teufeurs';
  const appUrl = (Deno.env.get('APP_URL') || 'https://les-teufeurs-app.vercel.app').replace(/\/$/, '');
  if (!supabaseUrl || !serviceRoleKey) return json({ error: 'Configuration Supabase incomplète.' }, 500);
  const supabase = createClient(supabaseUrl, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const { data: okSecret, error: secretError } = await supabase.rpc('check_email_cron_secret', { p_secret: req.headers.get('x-cron-secret') || '' });
  if (secretError || okSecret !== true) return json({ error: 'Non autorisé.' }, 401);
  // Sans clé Brevo, on ne touche pas à la file.
  if (!apiKey || !senderEmail) return json({ ok: false, skipped: 'brevo_not_configured' });

  const { data: rows, error: claimError } = await supabase.rpc('claim_notification_emails', { p_limit: 40 });
  if (claimError) { console.error('claim failed', claimError.message); return json({ error: 'Lecture de la file impossible.' }, 500); }

  let sent = 0, failed = 0, stopped = false;
  for (const row of (rows || []) as Array<{ id: number; notification_id: string; recipient_email: string; payload: Record<string, unknown>; type: string }>) {
    if (stopped) { await supabase.from('notification_email_queue').update({ claimed_at: null }).eq('id', row.id); continue; }
    const payload = row.payload || {};
    const message = typeof payload.message === 'string' ? payload.message : 'Tu as une nouvelle notification.';
    const subject = SUBJECTS[row.type] || 'Les Teufeurs';
    const link = `${appUrl}/`;
    const html = `<!DOCTYPE html><html><body style="margin:0;padding:24px;background:#0b0b0b;font-family:Arial,sans-serif;color:#f1f1ec">
<div style="max-width:520px;margin:0 auto;background:#151515;border-radius:12px;padding:24px">
<p style="margin:0 0 8px;font-size:12px;letter-spacing:2px;color:#9a9a92">LES TEUFEURS</p>
<h1 style="margin:0 0 16px;font-size:20px;color:#f1f1ec">${esc(subject)}</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:1.5">${esc(message)}</p>
<a href="${esc(link)}" style="display:inline-block;background:#f1f1ec;color:#0b0b0b;text-decoration:none;font-weight:bold;padding:12px 20px;border-radius:8px">Ouvrir l’app</a>
<p style="margin:24px 0 0;font-size:12px;color:#9a9a92">Tu reçois cet e-mail parce que les e-mails de notification sont activés dans Mon Espace. Tu peux les désactiver à tout moment.</p>
</div></body></html>`;
    const text = `${subject}\n\n${message}\n\nOuvrir l’app : ${link}\n\nTu peux désactiver ces e-mails dans Mon Espace.`;
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: { 'api-key': apiKey, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ sender: { email: senderEmail, name: senderName }, to: [{ email: row.recipient_email }], subject, htmlContent: html, textContent: text, tags: ['teufeurs', row.type] }),
      });
      if (res.ok) {
        const now = new Date().toISOString();
        await supabase.from('notification_email_queue').update({ sent_at: now, last_error: null }).eq('id', row.id);
        await supabase.from('notifications').update({ email_sent_at: now }).eq('id', row.notification_id);
        sent++;
      } else {
        const body = (await res.text()).slice(0, 500);
        await supabase.from('notification_email_queue').update({ last_error: `HTTP ${res.status} ${body}`, claimed_at: null }).eq('id', row.id);
        failed++;
        // Quota atteint ou clé refusée : on arrête ce passage, on réessaiera plus tard.
        if (res.status === 429 || res.status === 401 || res.status === 403 || res.status === 402) stopped = true;
      }
    } catch (e) {
      await supabase.from('notification_email_queue').update({ last_error: String((e as Error)?.message || e).slice(0, 500), claimed_at: null }).eq('id', row.id);
      failed++;
    }
  }
  return json({ ok: failed === 0, sent, failed });
});
