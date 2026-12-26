import type { ServerResponse } from 'node:http';
import {
  ADMIN_COOKIE_NAME,
  isTrustedSameOrigin,
  parseCookies,
  readJsonBody,
  sendJson,
  verifySessionToken,
  type VercelRequest,
} from '../admin/_lib/adminAuth.js';
import {
  upsertPushSubscription,
  validatePushSubscriptionInput,
  verifyFirebaseAdminBearer,
} from './_lib/pushService.js';

async function isAuthorized(req: VercelRequest): Promise<boolean> {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_COOKIE_NAME] || '';
  if (cookieToken && verifySessionToken(cookieToken)) return true;
  return verifyFirebaseAdminBearer(req);
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (!isTrustedSameOrigin(req)) {
    sendJson(res, 403, { error: 'Untrusted request origin.' });
    return;
  }
  if (!(await isAuthorized(req))) {
    sendJson(res, 401, { error: 'Admin sign-in required.' });
    return;
  }
  const body = await readJsonBody(req);
  const subscription = validatePushSubscriptionInput(body.subscription);
  if (!subscription) {
    sendJson(res, 400, { error: 'Invalid push subscription.' });
    return;
  }
  const result = upsertPushSubscription(subscription, body.deviceLabel);
  sendJson(res, 200, { ok: true, ...result });
}
