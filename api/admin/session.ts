import type { ServerResponse } from 'node:http';
import {
  ADMIN_COOKIE_NAME,
  parseCookies,
  sendJson,
  type VercelRequest,
  verifySessionToken,
} from './_lib/adminAuth.js';

export default function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_COOKIE_NAME] || '';
  const authHeader = req.headers.authorization || '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const token = cookieToken || bearerToken;
  sendJson(res, 200, { valid: Boolean(token && verifySessionToken(token)) });
}
