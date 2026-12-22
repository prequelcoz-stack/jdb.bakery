import type { ServerResponse } from 'node:http';
import { getClaimedAdminHash, sendJson, type VercelRequest } from './_lib/adminAuth.js';

export default function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim());
  if (envConfigured) {
    sendJson(res, 200, { configured: true, source: 'env' });
    return;
  }
  if (getClaimedAdminHash()) {
    sendJson(res, 200, { configured: true, source: 'claimed' });
    return;
  }
  sendJson(res, 200, { configured: false, source: 'none' });
}
