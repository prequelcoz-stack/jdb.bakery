import type { ServerResponse } from 'node:http';
import {
  getClientIp,
  isTrustedSameOrigin,
  readJsonBody,
  sendJson,
  type VercelRequest,
} from '../admin/_lib/adminAuth.js';
import {
  buildOrderPushPayload,
  checkPushNotifyRateLimit,
  sendPushToAll,
} from './_lib/pushService.js';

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
  const ip = getClientIp(req);
  if (!checkPushNotifyRateLimit(ip)) {
    sendJson(res, 429, { error: 'Too many notification requests.' });
    return;
  }
  const body = await readJsonBody(req);
  const payload = buildOrderPushPayload(body);
  if (!payload) {
    sendJson(res, 400, { error: 'Invalid order alert payload.' });
    return;
  }
  const result = await sendPushToAll(payload);
  sendJson(res, 200, { ok: true, sent: result.sent, total: result.total });
}
