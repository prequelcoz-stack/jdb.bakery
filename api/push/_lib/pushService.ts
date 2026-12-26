import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage } from 'node:http';
import * as webpushNs from 'web-push';
import type { PushSubscription } from 'web-push';

const webpush = (
  'default' in webpushNs && webpushNs.default ? webpushNs.default : webpushNs
) as typeof webpushNs;

const ADMIN_EMAIL = 'prequel.coz@gmail.com';
const DATA_DIR = path.resolve(process.cwd(), '.data');
const VAPID_FILE = path.join(DATA_DIR, 'vapid-keys.json');
const SUBS_FILE = path.join(DATA_DIR, 'push-subscriptions.json');
const MAX_SUBSCRIPTIONS = 12;

export interface StoredPushDevice {
  id: string;
  subscription: PushSubscription;
  deviceLabel: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PushNotificationPayload {
  title: string;
  body: string;
  tag: string;
  url: string;
  orderCode?: string;
}

interface VapidKeys {
  publicKey: string;
  privateKey: string;
  source: 'env' | 'file' | 'memory';
}

let cachedVapid: VapidKeys | null = null;
let memorySubs: StoredPushDevice[] | null = null;
let cachedFirebaseApiKey: string | null = null;

// Per-IP rate limiter for order push triggers
const notifyBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkPushNotifyRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = notifyBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    notifyBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 8) return false;
  bucket.count += 1;
  return true;
}

function getFirebaseApiKey(): string | null {
  if (cachedFirebaseApiKey) return cachedFirebaseApiKey;
  if (process.env.FIREBASE_API_KEY?.trim()) {
    cachedFirebaseApiKey = process.env.FIREBASE_API_KEY.trim();
    return cachedFirebaseApiKey;
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      if (parsed.apiKey) {
        cachedFirebaseApiKey = parsed.apiKey;
        return cachedFirebaseApiKey;
      }
    }
  } catch {
    // Ignore read failure
  }
  return null;
}

function ensureDataDir(): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    return true;
  } catch {
    return false;
  }
}

export function getVapidKeys(): VapidKeys {
  if (cachedVapid) return cachedVapid;

  const envPub = process.env.VAPID_PUBLIC_KEY?.trim();
  const envPriv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (envPub && envPriv) {
    cachedVapid = { publicKey: envPub, privateKey: envPriv, source: 'env' };
    return cachedVapid;
  }

  try {
    if (fs.existsSync(VAPID_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf8')) as {
        publicKey?: string;
        privateKey?: string;
      };
      if (parsed.publicKey && parsed.privateKey) {
        cachedVapid = {
          publicKey: parsed.publicKey,
          privateKey: parsed.privateKey,
          source: 'file',
        };
        return cachedVapid;
      }
    }
  } catch {
    // Fall through to generate
  }

  const generated = webpush.generateVAPIDKeys();
  if (ensureDataDir()) {
    try {
      fs.writeFileSync(
        VAPID_FILE,
        JSON.stringify({ publicKey: generated.publicKey, privateKey: generated.privateKey }, null, 2),
        { encoding: 'utf8', mode: 0o600 },
      );
      cachedVapid = {
        publicKey: generated.publicKey,
        privateKey: generated.privateKey,
        source: 'file',
      };
      return cachedVapid;
    } catch {
      // Read-only filesystem fallback (e.g. serverless)
    }
  }

  cachedVapid = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
    source: 'memory',
  };
  return cachedVapid;
}

function configureWebPush(): VapidKeys {
  const keys = getVapidKeys();
  const subject = process.env.VAPID_SUBJECT?.trim() || `mailto:${ADMIN_EMAIL}`;
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
  return keys;
}

function isAllowedPushEndpoint(endpoint: string): boolean {
  try {
    const parsed = new URL(endpoint);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    // Reject localhost / numeric loopback / private IPv4 targets
    if (
      host === 'localhost' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      /^\d{1,3}(\.\d{1,3}){3}$/.test(host) ||
      host === '::1' ||
      host.includes(':')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function validatePushSubscriptionInput(raw: unknown): PushSubscription | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as {
    endpoint?: unknown;
    keys?: { p256dh?: unknown; auth?: unknown };
  };
  const endpoint = typeof candidate.endpoint === 'string' ? candidate.endpoint.trim() : '';
  const p256dh = typeof candidate.keys?.p256dh === 'string' ? candidate.keys.p256dh.trim() : '';
  const auth = typeof candidate.keys?.auth === 'string' ? candidate.keys.auth.trim() : '';

  if (!endpoint || endpoint.length > 1000 || !isAllowedPushEndpoint(endpoint)) {
    return null;
  }
  if (!p256dh || p256dh.length > 300 || !/^[A-Za-z0-9\-_+=]+$/.test(p256dh)) {
    return null;
  }
  if (!auth || auth.length > 150 || !/^[A-Za-z0-9\-_+=]+$/.test(auth)) {
    return null;
  }

  return {
    endpoint,
    keys: { p256dh, auth },
  };
}

function readSubscriptions(): StoredPushDevice[] {
  if (memorySubs) return memorySubs;

  const envSeed = process.env.PUSH_SUBSCRIPTIONS_JSON?.trim();
  let list: StoredPushDevice[] = [];

  try {
    if (fs.existsSync(SUBS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUBS_FILE, 'utf8')) as unknown;
      if (Array.isArray(parsed)) {
        list = parsed.filter(
          (item): item is StoredPushDevice =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as StoredPushDevice).id === 'string' &&
            validatePushSubscriptionInput((item as StoredPushDevice).subscription) !== null,
        );
      }
    } else if (envSeed) {
      const parsed = JSON.parse(envSeed) as unknown;
      if (Array.isArray(parsed)) {
        list = parsed.filter(
          (item): item is StoredPushDevice =>
            Boolean(item) &&
            typeof item === 'object' &&
            typeof (item as StoredPushDevice).id === 'string' &&
            validatePushSubscriptionInput((item as StoredPushDevice).subscription) !== null,
        );
      }
    }
  } catch {
    list = [];
  }

  memorySubs = list;
  return list;
}

function writeSubscriptions(list: StoredPushDevice[]): void {
  const trimmed = list.slice(0, MAX_SUBSCRIPTIONS);
  memorySubs = trimmed;
  if (ensureDataDir()) {
    try {
      const tmpPath = `${SUBS_FILE}.tmp`;
      fs.writeFileSync(tmpPath, JSON.stringify(trimmed, null, 2), { encoding: 'utf8', mode: 0o600 });
      fs.renameSync(tmpPath, SUBS_FILE);
    } catch {
      // Keep in-memory copy on read-only filesystem
    }
  }
}

export function listRegisteredPushDevices(): Array<{
  id: string;
  deviceLabel: string;
  endpointHost: string;
  createdAtMs: number;
  updatedAtMs: number;
}> {
  return readSubscriptions().map((item) => {
    let endpointHost = 'push-service';
    try {
      endpointHost = new URL(item.subscription.endpoint).hostname;
    } catch {
      // Ignore
    }
    return {
      id: item.id,
      deviceLabel: item.deviceLabel,
      endpointHost,
      createdAtMs: item.createdAtMs,
      updatedAtMs: item.updatedAtMs,
    };
  });
}

export function upsertPushSubscription(
  subscription: PushSubscription,
  deviceLabelRaw?: unknown,
): { id: string; count: number } {
  const id = crypto.createHash('sha256').update(subscription.endpoint).digest('hex').slice(0, 16);
  const label =
    typeof deviceLabelRaw === 'string' && deviceLabelRaw.trim()
      ? deviceLabelRaw.trim().slice(0, 80)
      : 'Owner Device';
  const now = Date.now();
  const current = readSubscriptions();
  const existingIdx = current.findIndex((item) => item.id === id);

  let next: StoredPushDevice[];
  if (existingIdx >= 0) {
    next = [...current];
    next[existingIdx] = {
      ...next[existingIdx],
      subscription,
      deviceLabel: label,
      updatedAtMs: now,
    };
  } else {
    next = [
      { id, subscription, deviceLabel: label, createdAtMs: now, updatedAtMs: now },
      ...current,
    ].slice(0, MAX_SUBSCRIPTIONS);
  }

  writeSubscriptions(next);
  return { id, count: next.length };
}

export function removePushSubscription(endpointOrId: string): { count: number } {
  const target = endpointOrId.trim();
  const current = readSubscriptions();
  const next = current.filter(
    (item) => item.id !== target && item.subscription.endpoint !== target,
  );
  writeSubscriptions(next);
  return { count: next.length };
}

export async function sendPushToAll(
  payload: PushNotificationPayload,
): Promise<{ sent: number; failed: number; removed: number; total: number }> {
  const current = readSubscriptions();
  if (current.length === 0) {
    return { sent: 0, failed: 0, removed: 0, total: 0 };
  }

  configureWebPush();
  const encoded = JSON.stringify(payload);
  const expiredIds = new Set<string>();
  let sent = 0;
  let failed = 0;

  await Promise.all(
    current.map(async (device) => {
      try {
        await webpush.sendNotification(device.subscription, encoded, {
          TTL: 3600,
          urgency: 'high',
        });
        sent += 1;
      } catch (err: unknown) {
        const statusCode =
          typeof err === 'object' && err !== null && 'statusCode' in err
            ? Number((err as { statusCode?: unknown }).statusCode)
            : 0;
        if (statusCode === 404 || statusCode === 410) {
          expiredIds.add(device.id);
        } else {
          failed += 1;
        }
      }
    }),
  );

  if (expiredIds.size > 0) {
    const cleaned = current.filter((item) => !expiredIds.has(item.id));
    writeSubscriptions(cleaned);
  }

  return {
    sent,
    failed,
    removed: expiredIds.size,
    total: current.length - expiredIds.size,
  };
}

/**
 * Verifies a Firebase ID token against Google's Identity Toolkit lookup API
 * and checks that email matches the verified bakery owner email.
 */
export async function verifyFirebaseAdminBearer(req: IncomingMessage): Promise<boolean> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return false;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return false;

  const apiKey = getFirebaseApiKey();
  if (!apiKey) return false;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!res.ok) return false;
    const data = (await res.json()) as {
      users?: Array<{ email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    return (
      Boolean(user) &&
      user?.emailVerified === true &&
      user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase()
    );
  } catch {
    return false;
  }
}

export function buildOrderPushPayload(input: unknown): PushNotificationPayload | null {
  if (!input || typeof input !== 'object') return null;
  const body = input as {
    orderCode?: unknown;
    orderType?: unknown;
    itemCount?: unknown;
    estimatedTotal?: unknown;
  };

  const orderCode = typeof body.orderCode === 'string' ? body.orderCode.trim() : '';
  if (!/^JDB-[A-Z0-9]{4,12}$/.test(orderCode)) return null;

  const isCustomCake = body.orderType === 'custom_cake';
  const rawCount = typeof body.itemCount === 'number' ? Math.round(body.itemCount) : 1;
  const itemCount = Math.min(100, Math.max(1, rawCount));
  const rawTotal = typeof body.estimatedTotal === 'string' ? body.estimatedTotal.trim() : '';
  const estimatedTotal = rawTotal.slice(0, 80) || (isCustomCake ? 'Quote after review' : 'Check Admin');

  const title = isCustomCake
    ? `New Custom Cake Request (${orderCode})`
    : `New Order Received (${orderCode})`;
  const textBody = isCustomCake
    ? `A customer uploaded a custom cake request · ${estimatedTotal}. Tap to open Admin Portal.`
    : `${itemCount} ${itemCount === 1 ? 'item' : 'items'} · ${estimatedTotal}. Tap to accept or decline.`;

  return {
    title,
    body: textBody,
    tag: `jdb-order-${orderCode}`,
    url: '/?admin=1',
    orderCode,
  };
}
