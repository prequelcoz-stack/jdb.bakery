import { auth } from './firebase';
import { type StoreOrder } from '../types/order';

export type AdminNotificationPermission = NotificationPermission | 'unsupported';

export interface PushSyncStatus {
  supported: boolean;
  permission: AdminNotificationPermission;
  subscribed: boolean;
  deviceCount: number;
  error?: string;
}

const NOTIFICATION_ICON = '/pwa-192x192.png';

export function getNotificationPermission(): AdminNotificationPermission {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isBackgroundPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function isIOSNonStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const ua = window.navigator.userAgent || '';
  const isIOS = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  return isIOS && !isStandalone;
}

function getDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Owner Device';
  const ua = navigator.userAgent || '';
  if (/Android/i.test(ua)) return 'Android Phone';
  if (/iPhone/i.test(ua)) return 'iPhone (JDB Admin)';
  if (/iPad/i.test(ua)) return 'iPad (JDB Admin)';
  if (/Macintosh/i.test(ua)) return 'Mac Browser';
  if (/Windows/i.test(ua)) return 'Windows PC';
  return 'Owner Device';
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

async function getAdminAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'JDB-Admin',
  };
  try {
    const token = await auth.currentUser?.getIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  } catch {
    // Fall back to cookie session if ID token unavailable
  }
  return headers;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return null;
  try {
    return await Promise.race([
      navigator.serviceWorker.ready,
      new Promise<null>((resolve) => window.setTimeout(() => resolve(null), 4000)),
    ]);
  } catch {
    return null;
  }
}

export async function requestAdminNotificationPermission(): Promise<AdminNotificationPermission> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

async function fetchServerVapidPublicKey(): Promise<string> {
  const res = await fetch('/api/push/public-key', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error('Could not fetch notification key from server.');
  }
  const data = (await res.json()) as { publicKey?: string };
  if (!data.publicKey) {
    throw new Error('Notification key is missing on the server.');
  }
  return data.publicKey;
}

export async function getBackgroundPushStatus(): Promise<PushSyncStatus> {
  const permission = getNotificationPermission();
  if (!isBackgroundPushSupported()) {
    return { supported: false, permission, subscribed: false, deviceCount: 0 };
  }

  let subscribed = false;
  let deviceCount = 0;

  try {
    const reg = await getReadyRegistration();
    const existing = await reg?.pushManager.getSubscription();
    subscribed = Boolean(existing);
  } catch {
    subscribed = false;
  }

  try {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/push/devices', {
      credentials: 'include',
      cache: 'no-store',
      headers,
    });
    if (res.ok) {
      const data = (await res.json()) as { count?: number };
      if (typeof data.count === 'number') deviceCount = data.count;
    }
  } catch {
    // Non-fatal
  }

  return { supported: true, permission, subscribed, deviceCount };
}

/**
 * Registers this phone/browser with the Web Push server so new orders wake up
 * the phone's notification panel directly even when the app is closed in the background.
 */
export async function enableBackgroundPushNotifications(): Promise<PushSyncStatus> {
  const permission = await requestAdminNotificationPermission();
  if (permission !== 'granted') {
    return {
      supported: isBackgroundPushSupported(),
      permission,
      subscribed: false,
      deviceCount: 0,
      error:
        permission === 'denied'
          ? 'Notifications are blocked. Allow them in your phone or browser settings.'
          : 'Notification permission was not granted.',
    };
  }

  if (!isBackgroundPushSupported()) {
    return {
      supported: false,
      permission,
      subscribed: false,
      deviceCount: 0,
      error: isIOSNonStandalone()
        ? 'On iPhone, install JDB Admin to your Home Screen first, then tap Enable Background Push.'
        : 'Background push is not supported by this browser.',
    };
  }

  try {
    const reg = await getReadyRegistration();
    if (!reg) {
      return {
        supported: true,
        permission,
        subscribed: false,
        deviceCount: 0,
        error: 'App service worker is still starting. Please try again in a moment.',
      };
    }

    const publicKey = await fetchServerVapidPublicKey();
    const appServerKey = urlBase64ToUint8Array(publicKey);

    let subscription = await reg.pushManager.getSubscription();
    if (subscription) {
      // Ensure existing subscription belongs to the current server VAPID key
      try {
        const existingKey = subscription.options?.applicationServerKey;
        if (existingKey) {
          const existingBytes = new Uint8Array(existingKey);
          const sameKey =
            existingBytes.length === appServerKey.length &&
            existingBytes.every((b, idx) => b === appServerKey[idx]);
          if (!sameKey) {
            await subscription.unsubscribe();
            subscription = null;
          }
        }
      } catch {
        // Proceed with existing subscription
      }
    }

    if (!subscription) {
      subscription = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });
    }

    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        deviceLabel: getDeviceLabel(),
      }),
    });

    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        supported: true,
        permission,
        subscribed: false,
        deviceCount: 0,
        error: errData.error || 'Could not register this device for background alerts.',
      };
    }

    const data = (await res.json()) as { count?: number };
    return {
      supported: true,
      permission,
      subscribed: true,
      deviceCount: typeof data.count === 'number' ? data.count : 1,
    };
  } catch (err) {
    return {
      supported: true,
      permission,
      subscribed: false,
      deviceCount: 0,
      error:
        err instanceof Error ? err.message : 'Unable to enable background push notifications.',
    };
  }
}

/**
 * Silently re-syncs this phone's active PushSubscription with the server when
 * the owner returns to the Admin Portal (survives server restarts automatically).
 */
export async function syncExistingPushSubscription(): Promise<PushSyncStatus | null> {
  if (!isBackgroundPushSupported() || getNotificationPermission() !== 'granted') return null;
  try {
    const reg = await getReadyRegistration();
    const subscription = await reg?.pushManager.getSubscription();
    if (!subscription) return null;

    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/push/subscribe', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        deviceLabel: getDeviceLabel(),
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { count?: number };
    return {
      supported: true,
      permission: 'granted',
      subscribed: true,
      deviceCount: typeof data.count === 'number' ? data.count : 1,
    };
  } catch {
    return null;
  }
}

export async function disableBackgroundPushNotifications(): Promise<PushSyncStatus> {
  if (!isBackgroundPushSupported()) {
    return {
      supported: false,
      permission: getNotificationPermission(),
      subscribed: false,
      deviceCount: 0,
    };
  }

  let deviceCount = 0;
  try {
    const reg = await getReadyRegistration();
    const subscription = await reg?.pushManager.getSubscription();
    if (subscription) {
      const endpoint = subscription.endpoint;
      await subscription.unsubscribe().catch(() => {});
      const headers = await getAdminAuthHeaders();
      const res = await fetch('/api/push/unsubscribe', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({ endpoint }),
      });
      if (res.ok) {
        const data = (await res.json()) as { count?: number };
        if (typeof data.count === 'number') deviceCount = data.count;
      }
    }
  } catch {
    // Ignore errors during opt-out
  }

  return {
    supported: true,
    permission: getNotificationPermission(),
    subscribed: false,
    deviceCount,
  };
}

export async function sendServerTestPush(): Promise<{
  ok: boolean;
  sent: number;
  error?: string;
}> {
  try {
    const headers = await getAdminAuthHeaders();
    const res = await fetch('/api/push/test', {
      method: 'POST',
      credentials: 'include',
      headers,
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      sent?: number;
      total?: number;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      return { ok: false, sent: 0, error: data.error || 'Could not send test push.' };
    }
    return { ok: true, sent: typeof data.sent === 'number' ? data.sent : 0 };
  } catch {
    return { ok: false, sent: 0, error: 'Network error while sending test push.' };
  }
}

/**
 * Non-blocking trigger called immediately after a customer order commits to Firestore.
 * Sends a high-urgency Web Push straight to every registered owner phone.
 */
export async function triggerOrderBackgroundPush(input: {
  orderCode: string;
  orderType: 'standard' | 'custom_cake';
  itemCount: number;
  estimatedTotal: string;
}): Promise<void> {
  try {
    await fetch('/api/push/notify-order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'JDB-Admin',
      },
      body: JSON.stringify(input),
    });
  } catch {
    // Never interrupt customer checkout if background push trigger fails
  }
}

async function dispatchSystemNotification(
  title: string,
  options: NotificationOptions & { vibrate?: number[]; renotify?: boolean },
  onClick?: () => void,
): Promise<boolean> {
  if (getNotificationPermission() !== 'granted') return false;

  const reg = await getReadyRegistration();
  if (reg && typeof reg.showNotification === 'function') {
    try {
      await reg.showNotification(title, options);
      return true;
    } catch {
      // Fall through to standard Notification API
    }
  }

  try {
    const notification = new Notification(title, {
      body: options.body,
      icon: options.icon,
      badge: options.badge,
      tag: options.tag,
      requireInteraction: options.requireInteraction,
    });
    notification.onclick = () => {
      try {
        window.focus();
      } catch {
        // Ignore focus errors
      }
      onClick?.();
      notification.close();
    };
    return true;
  } catch {
    return false;
  }
}

export async function showNewOrderNotification(
  order: StoreOrder,
  onClick?: () => void,
): Promise<boolean> {
  const isCustomCake = order.orderType === 'custom_cake';
  const title = isCustomCake
    ? `New Custom Cake Request (${order.orderCode})`
    : `New Order Received (${order.orderCode})`;
  const body = `${order.customerName} · ${order.estimatedTotal}\n${order.itemsSummary}`.slice(0, 180);

  return dispatchSystemNotification(
    title,
    {
      body,
      icon: NOTIFICATION_ICON,
      badge: NOTIFICATION_ICON,
      tag: `jdb-order-${order.orderCode}`,
      renotify: true,
      requireInteraction: true,
      vibrate: [350, 120, 350, 120, 350],
      data: { url: '/?admin=1', orderCode: order.orderCode },
    },
    onClick,
  );
}

export async function showTestAdminNotification(onClick?: () => void): Promise<boolean> {
  return dispatchSystemNotification(
    'JDB Admin Alerts Active',
    {
      body: 'You will receive instant notifications here whenever a customer places an order.',
      icon: NOTIFICATION_ICON,
      badge: NOTIFICATION_ICON,
      tag: 'jdb-admin-test',
      renotify: true,
      vibrate: [180, 80, 180],
      data: { url: '/?admin=1' },
    },
    onClick,
  );
}
