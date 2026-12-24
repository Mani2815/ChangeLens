import crypto from 'node:crypto';
import { AppError } from '../utils/AppError.js';

function timingSafeEquals(provided, expected) {
  const hashA = crypto.createHash('sha256').update(String(provided)).digest();
  const hashB = crypto.createHash('sha256').update(String(expected)).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function extractAccessKey(req) {
  const headerKey = req.get('x-demo-access-key');
  if (headerKey) {
    return headerKey.trim();
  }

  const authHeader = req.get('authorization');
  if (authHeader && /^Bearer\s+/i.test(authHeader)) {
    return authHeader.replace(/^Bearer\s+/i, '').trim();
  }

  return '';
}

/**
 * Protects all writable and data-bearing API routes when DEMO_ACCESS_KEY is configured.
 *
 * - Required in production (enforced by env.js) so a hosted instance cannot run unrestricted.
 * - Cannot be bypassed by omitting Origin or calling the backend URL directly.
 * - Uses SHA-256 + crypto.timingSafeEqual to avoid length/timing leaks.
 */
export function createDemoAccessMiddleware({ demoAccessKey = '' } = {}) {
  const expectedKey = typeof demoAccessKey === 'string' ? demoAccessKey.trim() : '';

  return (req, _res, next) => {
    if (!expectedKey || req.method === 'OPTIONS') {
      return next();
    }

    const providedKey = extractAccessKey(req);
    if (!providedKey || !timingSafeEquals(providedKey, expectedKey)) {
      return next(new AppError(401, 'DEMO_ACCESS_REQUIRED', 'Valid demo access key is required.'));
    }

    return next();
  };
}
