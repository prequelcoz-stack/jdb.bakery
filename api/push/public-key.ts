import type { ServerResponse } from 'node:http';
import { sendJson, type VercelRequest } from '../admin/_lib/adminAuth.js';
import { getVapidKeys } from './_lib/pushService.js';

export default function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  const keys = getVapidKeys();
  sendJson(res, 200, { publicKey: keys.publicKey, source: keys.source });
}
