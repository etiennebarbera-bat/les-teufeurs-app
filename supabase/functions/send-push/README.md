# send-push

Fonction Edge Supabase qui envoie une notification Web Push à tous les appareils
abonnés d'un membre (`push_subscriptions`) quand une ligne est créée dans `notifications`.

- `verify_jwt` : activé en production.
- Appel attendu : webhook POST avec le corps `{ "record": { "id": ..., "user_id": ... } }`
  et l'en-tête `x-webhook-secret` égal au secret `PUSH_WEBHOOK_SECRET`.
- Secrets à définir dans Supabase (jamais dans le dépôt) : `PUSH_WEBHOOK_SECRET`,
  `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`.
  `SUPABASE_URL` et `SUPABASE_SERVICE_ROLE_KEY` sont fournis automatiquement.
- Les abonnements expirés (404/410) sont supprimés.

Déploiement : `supabase functions deploy send-push --project-ref <ref>`.
