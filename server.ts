import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import {
  buildOrderPushPayload,
  checkPushNotifyRateLimit,
  getVapidKeys,
  listRegisteredPushDevices,
  removePushSubscription,
  sendPushToAll,
  upsertPushSubscription,
  validatePushSubscriptionInput,
  verifyFirebaseAdminBearer,
} from './api/push/_lib/pushService.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Ephemeral HMAC key if SESSION_SECRET is unset (never committed to source)
const SESSION_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

// Optional first-run claimed scrypt hash (active only when ADMIN_PASSWORD env var is unset)
let claimedAdminHash: { salt: string; hash: string } | null = null;

// Lightweight per-IP rate limiter for admin verification attempts
const attemptBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const bucket = attemptBuckets.get(ip);
  if (!bucket || now > bucket.resetAt) {
    attemptBuckets.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (bucket.count >= 12) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function constantTimeMatch(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

const ADMIN_COOKIE_NAME = 'jdb_admin_session';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) result[key] = decodeURIComponent(val);
  }
  return result;
}

function setAdminCookie(res: Response, token: string): void {
  res.append(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function clearAdminCookie(res: Response): void {
  res.append(
    'Set-Cookie',
    `${ADMIN_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`,
  );
}

function issueSessionToken(): string {
  // Persistent token stays valid until the owner logs out manually
  const payload = Buffer.from(
    JSON.stringify({ role: 'admin', iat: Date.now() }),
    'utf8',
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_KEY)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifySessionToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payload, signature] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_KEY)
    .update(payload)
    .digest('base64url');
  if (!constantTimeMatch(signature, expected)) return false;
  try {
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      role?: string;
    };
    return decoded.role === 'admin';
  } catch {
    return false;
  }
}

function isTrustedSameOrigin(req: Request): boolean {
  if (req.headers['x-requested-with'] === 'JDB-Admin') return true;
  const origin = req.headers.origin;
  const host = (req.headers['x-forwarded-host'] as string | undefined) || req.headers.host;
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host.split(',')[0].trim();
  } catch {
    return false;
  }
}

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.use('/api/admin', (_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/admin/status', (_req: Request, res: Response) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim());
    if (envConfigured) {
      res.json({ configured: true, source: 'env' });
      return;
    }
    if (claimedAdminHash) {
      res.json({ configured: true, source: 'claimed' });
      return;
    }
    res.json({ configured: false, source: 'none' });
  });

  app.post('/api/admin/setup', (req: Request, res: Response) => {
    if (!isTrustedSameOrigin(req)) {
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim());
    if (envConfigured || claimedAdminHash) {
      res.status(409).json({
        error: 'Admin password is already set. Please enter the existing password to log in.',
        alreadyConfigured: true,
      });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const derived = crypto.scryptSync(password, salt, 64).toString('hex');
    claimedAdminHash = { salt, hash: derived };
    setAdminCookie(res, issueSessionToken());
    res.json({ ok: true });
  });

  app.post('/api/admin/verify', (req: Request, res: Response) => {
    if (!isTrustedSameOrigin(req)) {
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(ip)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a minute and try again.' });
      return;
    }
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!password || password.length > 128) {
      res.status(400).json({ error: 'Please enter a valid password.' });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (envPassword) {
      if (constantTimeMatch(password, envPassword)) {
        setAdminCookie(res, issueSessionToken());
        res.json({ ok: true });
        return;
      }
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    if (claimedAdminHash) {
      const derived = crypto.scryptSync(password, claimedAdminHash.salt, 64).toString('hex');
      if (constantTimeMatch(derived, claimedAdminHash.hash)) {
        setAdminCookie(res, issueSessionToken());
        res.json({ ok: true });
        return;
      }
      res.status(401).json({ error: 'Incorrect admin password.' });
      return;
    }

    res.status(412).json({
      error: 'Admin password is not configured yet.',
      needsSetup: true,
    });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    if (!isTrustedSameOrigin(req)) {
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }
    clearAdminCookie(res);
    res.json({ ok: true });
  });

  app.get('/api/admin/session', (req: Request, res: Response) => {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[ADMIN_COOKIE_NAME] || '';
    const authHeader = req.headers.authorization || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
    const token = cookieToken || bearerToken;
    res.json({ valid: Boolean(token && verifySessionToken(token)) });
  });

  // ---- Background Web Push endpoints (delivers straight to phone notification panel) ----
  const isAdminAuthorizedForPush = async (req: Request): Promise<boolean> => {
    const cookies = parseCookies(req.headers.cookie);
    const cookieToken = cookies[ADMIN_COOKIE_NAME] || '';
    if (cookieToken && verifySessionToken(cookieToken)) return true;
    return verifyFirebaseAdminBearer(req);
  };

  app.use('/api/push', (_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/push/public-key', (_req: Request, res: Response) => {
    const keys = getVapidKeys();
    res.json({ publicKey: keys.publicKey, source: keys.source });
  });

  app.get('/api/push/devices', async (req: Request, res: Response) => {
    if (!(await isAdminAuthorizedForPush(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const devices = listRegisteredPushDevices();
    res.json({ devices, count: devices.length });
  });

  app.post('/api/push/subscribe', async (req: Request, res: Response) => {
    if (!isTrustedSameOrigin(req)) {
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }
    if (!(await isAdminAuthorizedForPush(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const subscription = validatePushSubscriptionInput(req.body?.subscription);
    if (!subscription) {
      res.status(400).json({ error: 'Invalid push subscription.' });
      return;
    }
    const result = upsertPushSubscription(subscription, req.body?.deviceLabel);
    res.json({ ok: true, ...result });
  });

  app.post('/api/push/unsubscribe', async (req: Request, res: Response) => {
    if (!isTrustedSameOrigin(req)) {
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }
    if (!(await isAdminAuthorizedForPush(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const target =
      typeof req.body?.endpoint === 'string'
        ? req.body.endpoint
        : typeof req.body?.id === 'string'
          ? req.body.id
          : '';
    if (!target) {
      res.status(400).json({ error: 'Missing subscription identifier.' });
      return;
    }
    const result = removePushSubscription(target);
    res.json({ ok: true, ...result });
  });

  app.post('/api/push/test', async (req: Request, res: Response) => {
    if (!isTrustedSameOrigin(req)) {
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }
    if (!(await isAdminAuthorizedForPush(req))) {
      res.status(401).json({ error: 'Admin sign-in required.' });
      return;
    }
    const result = await sendPushToAll({
      title: 'JDB Admin Background Push Ready!',
      body: 'New bakery orders will appear right here in your phone notification panel even when the app is closed.',
      tag: 'jdb-admin-test',
      url: '/?admin=1',
    });
    res.json({ ok: true, ...result });
  });

  app.post('/api/push/notify-order', async (req: Request, res: Response) => {
    if (!isTrustedSameOrigin(req)) {
      res.status(403).json({ error: 'Untrusted request origin.' });
      return;
    }
    const ip = req.ip || 'unknown';
    if (!checkPushNotifyRateLimit(ip)) {
      res.status(429).json({ error: 'Too many notification requests.' });
      return;
    }
    const payload = buildOrderPushPayload(req.body);
    if (!payload) {
      res.status(400).json({ error: 'Invalid order alert payload.' });
      return;
    }
    const result = await sendPushToAll(payload);
    res.json({ ok: true, sent: result.sent, total: result.total });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JDB Bakery server listening on http://localhost:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
