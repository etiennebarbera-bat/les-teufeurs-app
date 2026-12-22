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
  new_events: 'De nouvelles teufs sur Les Teufeurs',
  welcome: 'Bienvenue chez Les Teufeurs, ta prochaine teuf commence ici',
};

const INSTAGRAM_URL = 'https://www.instagram.com/lesteufeurs.app/';
const LOGO_URL = 'https://les-teufeurs-app.vercel.app/logo-transparent.png';

const BUTTONS: Record<string, string> = {
  carpool_request: 'Voir la demande',
  carpool_accepted: 'Confirmer ma place',
  carpool_confirm_reminder: 'Confirmer ma place',
  carpool_seat_released: 'Voir mon covoiturage',
  carpool_passenger_confirmed: 'Voir mon covoiturage',
  carpool_passenger_withdrew: 'Voir mon covoiturage',
  carpool_request_cancelled: 'Voir mon covoiturage',
  carpool_offer_cancelled: 'Trouver un autre trajet',
  carpool_expired: 'Trouver un autre trajet',
  carpool_declined: 'Trouver un autre trajet',
  new_event: 'Voir l’événement',
  new_events: 'Voir les teufs',
  welcome: 'Ouvrir Les Teufeurs',
};

// Mail de bienvenue : plusieurs paragraphes au lieu du message unique.
const welcomeParagraphs = (prenom: string) => [
  `Salut ${prenom || 'Teufeur'} ! Ton compte est prêt.`,
  'Dans l’app, tu trouves l’agenda des teufs de la Côte d’Azur, tu indiques celles où tu vas, et tu peux proposer ou trouver un covoit’ pour y aller.',
  'Tu peux aussi découvrir les DJs Teufeur et leurs liens, grimper au classement et proposer une soirée qui manque au calendrier.',
  'Astuce : installe l’app sur ton écran d’accueil et active les notifications pour ne rater aucune date.',
];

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
    const button = BUTTONS[row.type] || 'Ouvrir l’app';
    const isWelcome = row.type === 'welcome';
    const paragraphs = isWelcome ? welcomeParagraphs(typeof payload.prenom === 'string' ? payload.prenom.trim() : '') : [message];
    const bodyHtml = paragraphs.map((p) => esc(p)).join('<br><br>');
    const footerNote = isWelcome
      ? 'Prends soin de toi en soirée : de l’eau et des bouchons d’oreille. Tu reçois cet e-mail parce que tu viens de créer ton compte Les Teufeurs.'
      : 'Tu reçois cet e-mail parce que les e-mails de notification sont activés dans Mon Espace. Tu peux les désactiver à tout moment.';
    const html = `<!DOCTYPE html>
<html lang="fr">
<head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@800&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#0a0a0a;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0a0a;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#111111;border:1px solid #282824;border-top:3px solid #C7FF00;padding:32px;">
          <tr>
            <td align="center" style="padding-bottom:24px;">
              <img src="${LOGO_URL}" alt="Les Teufeurs" width="140" style="display:block;border:0;margin:0 auto;">
            </td>
          </tr>
          <tr>
            <td style="color:#f1f1ec;font-family:'Barlow Condensed','Arial Narrow',Impact,Arial,sans-serif;font-size:30px;font-weight:800;line-height:1;padding-bottom:16px;">
              ${esc(subject)}
            </td>
          </tr>
          <tr>
            <td style="color:#d1d1c8;font-size:16px;line-height:1.5;padding-bottom:24px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td align="center" style="padding-bottom:24px;">
              <a href="${esc(link)}" style="display:inline-block;background:#C7FF00;color:#0a0a0a;text-decoration:none;font-weight:bold;font-size:13px;letter-spacing:2px;text-transform:uppercase;padding:15px 26px;">
                ${esc(button)}
              </a>
            </td>
          </tr>
          <tr>
            <td style="color:#8d8d84;font-size:13px;line-height:1.5;">
              Si le bouton ne marche pas, copie ce lien dans ton navigateur :<br>
              <span style="color:#C7FF00;word-break:break-all;">${esc(link)}</span>
            </td>
          </tr>
          <tr>
            <td align="center" style="color:#8d8d84;font-size:13px;line-height:1.5;padding-top:24px;">
              Les Teufs de la semaine sont aussi sur Instagram :
              <a href="${INSTAGRAM_URL}" style="color:#C7FF00;text-decoration:none;font-weight:bold;">@lesteufeurs.app</a>
            </td>
          </tr>
          <tr>
            <td style="color:#77776d;font-size:12px;padding-top:24px;border-top:1px solid #282824;">
              ${esc(footerNote)}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
    const text = `${subject}\n\n${paragraphs.join('\n\n')}\n\nOuvrir l’app : ${link}\n\nSuis-nous sur Instagram : ${INSTAGRAM_URL}\n\n${footerNote}`;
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
