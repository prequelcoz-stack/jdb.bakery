import type { ServerResponse } from 'node:http';
import {
  clearAdminCookie,
  isTrustedSameOrigin,
  sendJson,
  type VercelRequest,
} from './_lib/adminAuth.js';

export default function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (!isTrustedSameOrigin(req)) {
    sendJson(res, 403, { error: 'Untrusted request origin.' });
    return;
  }
  clearAdminCookie(res);
  sendJson(res, 200, { ok: true });
}
