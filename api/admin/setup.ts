import crypto from 'node:crypto';
import type { ServerResponse } from 'node:http';
import {
  appendAdminCookie,
  getClaimedAdminHash,
  issueSessionToken,
  readJsonBody,
  sendJson,
  setClaimedAdminHash,
  type VercelRequest,
} from './_lib/adminAuth.js';

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim());
  if (envConfigured || getClaimedAdminHash()) {
    sendJson(res, 409, { error: 'Admin password is already configured.' });
    return;
  }
  const body = await readJsonBody(req);
  const password = typeof body.password === 'string' ? body.password : '';
  if (password.length < 6 || password.length > 128) {
    sendJson(res, 400, { error: 'Password must be between 6 and 128 characters.' });
    return;
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  setClaimedAdminHash({ salt, hash: derived });
  appendAdminCookie(res, issueSessionToken());
  sendJson(res, 200, { ok: true });
}
