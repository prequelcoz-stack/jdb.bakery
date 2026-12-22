import crypto from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

// Shared helper for Vercel serverless admin auth endpoints (/api/admin/*).
// Ephemeral fallback key keeps local/preview safe without hardcoding secrets;
// set SESSION_SECRET in Vercel Environment Variables for persistent sessions across cold starts.
const SESSION_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

export const ADMIN_COOKIE_NAME = 'jdb_admin_session';
const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

// In-memory state (used only when ADMIN_PASSWORD env var is unset)
let claimedAdminHash: { salt: string; hash: string } | null = null;
const attemptBuckets = new Map<string, { count: number; resetAt: number }>();

export type VercelRequest = IncomingMessage & {
  body?: unknown;
};

export function getClaimedAdminHash() {
  return claimedAdminHash;
}

export function setClaimedAdminHash(hash: { salt: string; hash: string }) {
  claimedAdminHash = hash;
}

export function checkRateLimit(ip: string): boolean {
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

export function constantTimeMatch(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        result[key] = decodeURIComponent(val);
      } catch {
        result[key] = val;
      }
    }
  }
  return result;
}

export function issueSessionToken(): string {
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

export function verifySessionToken(token: string): boolean {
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

export function appendAdminCookie(res: ServerResponse, token: string): void {
  const cookie = `${ADMIN_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${ONE_YEAR_SECONDS}; HttpOnly; Secure; SameSite=None; Partitioned`;
  const prev = res.getHeader('Set-Cookie');
  if (!prev) {
    res.setHeader('Set-Cookie', cookie);
  } else if (Array.isArray(prev)) {
    res.setHeader('Set-Cookie', [...prev, cookie]);
  } else {
    res.setHeader('Set-Cookie', [String(prev), cookie]);
  }
}

export function clearAdminCookie(res: ServerResponse): void {
  const cookie = `${ADMIN_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`;
  res.setHeader('Set-Cookie', cookie);
}

export function isTrustedSameOrigin(req: IncomingMessage): boolean {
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

export function getClientIp(req: IncomingMessage): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket?.remoteAddress || 'unknown';
}

export async function readJsonBody(req: VercelRequest): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return new Promise((resolve) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      total += chunk.length;
      if (total <= 16_384) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        resolve(raw ? (JSON.parse(raw) as Record<string, unknown>) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

export function sendJson(res: ServerResponse, statusCode: number, data: unknown): void {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}
