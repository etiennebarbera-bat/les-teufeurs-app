import { supabase } from './supabase';

export function isIOSInstallRequired() {
  if (typeof navigator === 'undefined' || typeof window === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
  return isIOS && !installed;
}

function decodeVapidKey(base64String) {
  const padded = base64String.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(base64String.length / 4) * 4, '=');
  const raw = atob(padded);
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

export async function registerPushServiceWorker() {
  if (!('serviceWorker' in navigator)) throw new Error('Ce navigateur ne prend pas en charge les notifications push.');
  return navigator.serviceWorker.register('/sw.js', { scope: '/' });
}

export async function enablePush(userId) {
  if (!userId) throw new Error('Connectez-vous pour activer les notifications.');
  if (isIOSInstallRequired()) throw new Error('Sur iPhone/iPad, ajoutez d’abord l’app à l’écran d’accueil puis ouvrez-la depuis cette icône (iOS 16.4+).');
  if (!('Notification' in window) || !('PushManager' in window)) throw new Error('Les notifications push ne sont pas prises en charge par ce navigateur.');
  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) throw new Error('Clé publique VAPID absente : configurez VITE_VAPID_PUBLIC_KEY puis redéployez.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error(permission === 'denied' ? 'Autorisation refusée dans les réglages du navigateur.' : 'Autorisation de notification non accordée.');
  const registration = await registerPushServiceWorker();
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: decodeVapidKey(vapidPublicKey) });
  const { endpoint, keys = {} } = subscription.toJSON();
  if (!endpoint || !keys.p256dh || !keys.auth) throw new Error('Le navigateur a fourni un abonnement incomplet.');
  const { error } = await supabase.from('push_subscriptions').upsert({ user_id: userId, endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' });
  if (error) throw error;
  return subscription;
}

export async function getPushEnabled(userId) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator) || !('PushManager' in window) || !userId) return false;
  const registration = await navigator.serviceWorker.getRegistration('/');
  const subscription = await registration?.pushManager?.getSubscription();
  if (!subscription) return false;
  const { data, error } = await supabase.from('push_subscriptions').select('endpoint').eq('endpoint', subscription.endpoint).eq('user_id', userId).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
