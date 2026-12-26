import type { ServerResponse } from 'node:http';
import {
  ADMIN_COOKIE_NAME,
  parseCookies,
  sendJson,
  verifySessionToken,
  type VercelRequest,
} from '../admin/_lib/adminAuth.js';
import {
  listRegisteredPushDevices,
  verifyFirebaseAdminBearer,
} from './_lib/pushService.js';

async function isAuthorized(req: VercelRequest): Promise<boolean> {
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_COOKIE_NAME] || '';
  if (cookieToken && verifySessionToken(cookieToken)) return true;
  return verifyFirebaseAdminBearer(req);
}

export default async function handler(req: VercelRequest, res: ServerResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }
  if (!(await isAuthorized(req))) {
    sendJson(res, 401, { error: 'Admin sign-in required.' });
    return;
  }
  const devices = listRegisteredPushDevices();
  sendJson(res, 200, { devices, count: devices.length });
}
