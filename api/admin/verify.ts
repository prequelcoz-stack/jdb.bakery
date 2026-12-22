import crypto from 'node:crypto';
import type { ServerResponse } from 'node:http';
import {
  appendAdminCookie,
  checkRateLimit,
  constantTimeMatch,
  getClaimedAdminHash,
  getClientIp,
  isTrustedSameOrigin,
  issueSessionToken,
  readJsonBody,
  sendJson,
  type VercelRequest,
} from './_lib/adminAuth.js';

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (!isTrustedSameOrigin(req)) {
    sendJson(res, 403, { error: 'Untrusted request origin.' });
    return;
  }
  const ip = getClientIp(req);
  if (!checkRateLimit(ip)) {
    sendJson(res, 429, { error: 'Too many attempts. Please wait a minute and try again.' });
    return;
  }
  const body = await readJsonBody(req);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!password || password.length > 128) {
    sendJson(res, 400, { error: 'Please enter a valid password.' });
    return;
  }

  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (envPassword) {
    if (constantTimeMatch(password, envPassword)) {
      appendAdminCookie(res, issueSessionToken());
      sendJson(res, 200, { ok: true });
      return;
    }
    sendJson(res, 401, { error: 'Incorrect admin password.' });
    return;
  }

  const claimed = getClaimedAdminHash();
  if (claimed) {
    const derived = crypto.scryptSync(password, claimed.salt, 64).toString('hex');
    if (constantTimeMatch(derived, claimed.hash)) {
      appendAdminCookie(res, issueSessionToken());
      sendJson(res, 200, { ok: true });
      return;
    }
    sendJson(res, 401, { error: 'Incorrect admin password.' });
    return;
  }

  sendJson(res, 412, {
    error: 'Admin password is not configured yet.',
    needsSetup: true,
  });
}
