const ipBuckets = new Map();
const loginFailures = new Map();
const MAX_MAP_SIZE = 10000;

function pruneExpired(map, now) {
  if (map.size <= MAX_MAP_SIZE) return;
  for (const [k, v] of map) {
    if ((v.until || v.lockedUntil || 0) <= now) map.delete(k);
    if (map.size <= MAX_MAP_SIZE * 0.8) break;
  }
  if (map.size > MAX_MAP_SIZE) {
    const firstKey = map.keys().next().value;
    if (firstKey) map.delete(firstKey);
  }
}

export function extractClientInfo(req) {
  const xff = req.headers.get('x-forwarded-for') || '';
  const realIp = req.headers.get('x-real-ip') || '';
  const rawIp = xff.split(',')[0].trim() || realIp.trim() || 'unknown';
  const ip = rawIp.replace(/[^a-fA-F0-9:.,_-]/g, '').slice(0, 64) || 'unknown';
  const ua = String(req.headers.get('user-agent') || '').replace(/[\r\n\t\x00-\x1f]/g, ' ').slice(0, 180);
  let path = '/';
  try {
    path = new URL(req.url).pathname.slice(0, 160);
  } catch {
    path = '/';
  }
  return {
    ip,
    ua,
    method: String(req.method || 'GET').slice(0, 12),
    path,
    origin: String(req.headers.get('origin') || '').slice(0, 120),
    secFetchSite: String(req.headers.get('sec-fetch-site') || '').slice(0, 32),
  };
}

export function maskEmail(email) {
  const s = String(email || '').trim().toLowerCase();
  const at = s.indexOf('@');
  if (at <= 0) return null;
  const local = s.slice(0, at);
  const domain = s.slice(at + 1);
  return local[0] + '***@' + domain;
}

export function checkIpRateLimit(ip, bucket = 'api', maxPerWindow = 120, windowMs = 60000) {
  const now = Date.now();
  pruneExpired(ipBuckets, now);
  const key = `${bucket}:${ip || 'unknown'}`;
  const entry = ipBuckets.get(key);
  if (!entry || entry.until <= now) {
    ipBuckets.set(key, { count: 1, until: now + windowMs });
    return { allowed: true, remaining: maxPerWindow - 1, resetAt: now + windowMs };
  }
  if (entry.count >= maxPerWindow) {
    return { allowed: false, remaining: 0, resetAt: entry.until };
  }
  entry.count += 1;
  return { allowed: true, remaining: maxPerWindow - entry.count, resetAt: entry.until };
}

export function checkLoginBruteForce(ip, email) {
  const now = Date.now();
  pruneExpired(loginFailures, now);
  const keys = [`ip:${ip}`, email ? `id:${ip}:${email}` : null].filter(Boolean);
  for (const key of keys) {
    const entry = loginFailures.get(key);
    if (entry && entry.lockedUntil && entry.lockedUntil > now) {
      return { blocked: true, retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000) };
    }
  }
  return { blocked: false, retryAfterSec: 0 };
}

export function recordLoginFailure(ip, email, maxFailures = 5, lockoutMs = 15 * 60 * 1000) {
  const now = Date.now();
  pruneExpired(loginFailures, now);
  const keys = [`ip:${ip}`, email ? `id:${ip}:${email}` : null].filter(Boolean);
  let locked = false;
  for (const key of keys) {
    const limit = key.startsWith('ip:') ? maxFailures * 2 : maxFailures;
    const entry = loginFailures.get(key) || { count: 0, until: now + lockoutMs, lockedUntil: 0 };
    if (entry.until <= now) {
      entry.count = 0;
      entry.until = now + lockoutMs;
      entry.lockedUntil = 0;
    }
    entry.count += 1;
    if (entry.count >= limit) {
      entry.lockedUntil = now + lockoutMs;
      locked = true;
    }
    loginFailures.set(key, entry);
  }
  return { locked };
}

export function clearLoginFailures(ip, email) {
  if (email) loginFailures.delete(`id:${ip}:${email}`);
}

export function hasSuspiciousPath(pathname) {
  const raw = String(pathname || '');
  const lower = raw.toLowerCase();
  return (
    raw.includes('..') ||
    raw.includes('\\') ||
    raw.includes('\0') ||
    lower.includes('%2e%2e') ||
    lower.includes('%5c') ||
    lower.includes('%00') ||
    /[\x00-\x1f\x7f]/.test(raw)
  );
}

export function logSecurityEvent(event, req, extra = {}) {
  const info = extractClientInfo(req);
  const record = {
    ts: new Date().toISOString(),
    level: extra.level || (event.includes('FAIL') || event.includes('BLOCK') || event.includes('LIMIT') || event.includes('LOCKOUT') ? 'warn' : 'info'),
    event,
    ip: info.ip,
    method: info.method,
    path: info.path,
    ua: info.ua,
    ...(extra.userId ? { userId: String(extra.userId).slice(0, 64) } : {}),
    ...(extra.email ? { email: maskEmail(extra.email) } : {}),
    ...(extra.reason ? { reason: String(extra.reason).slice(0, 120) } : {}),
    ...(extra.status ? { status: extra.status } : {}),
  };
  if (record.level === 'warn') console.warn(JSON.stringify(record));
  else console.info(JSON.stringify(record));
  return record;
}

export function resetSecurityStateForTests() {
  ipBuckets.clear();
  loginFailures.clear();
}
