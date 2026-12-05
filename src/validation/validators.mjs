const VALID_ID = /^[A-Za-z0-9_-]{1,100}$/;
const FORBIDDEN_IDS = new Set(['__proto__', 'constructor', 'prototype', '__creative_preferences']);
const HEX_COLOR = /^#[0-9a-f]{6}$/i;

export function isValidId(id) {
  return typeof id === 'string' && VALID_ID.test(id) && !FORBIDDEN_IDS.has(id);
}

export function isValidHex(color) {
  return typeof color === 'string' && HEX_COLOR.test(color);
}

export function validateBinaryImage(rawBytes, contentType = 'image/webp', maxBytes = 2 * 1024 * 1024) {
  const raw = Buffer.isBuffer(rawBytes) ? rawBytes : Buffer.from(rawBytes || []);
  if (raw.length < 12 || raw.length > maxBytes) return { ok: false, reason: 'SIZE_OR_EMPTY' };
  const normalized = String(contentType || '').split(';')[0].trim().toLowerCase();
  if (!['image/webp', 'image/png', 'image/jpeg'].includes(normalized)) return { ok: false, reason: 'CONTENT_TYPE' };
  if (normalized === 'image/png') {
    const pngSig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    if (!pngSig.every((b, i) => raw[i] === b)) return { ok: false, reason: 'MAGIC_PNG' };
  } else if (normalized === 'image/jpeg') {
    if (raw[0] !== 0xff || raw[1] !== 0xd8 || raw[2] !== 0xff) return { ok: false, reason: 'MAGIC_JPEG' };
  } else if (normalized === 'image/webp') {
    if (raw.subarray(0, 4).toString('ascii') !== 'RIFF' || raw.subarray(8, 12).toString('ascii') !== 'WEBP') {
      return { ok: false, reason: 'MAGIC_WEBP' };
    }
  }
  return { ok: true, contentType: normalized, byteLength: raw.length };
}

export function validateDataImage(dataUrl, maxBytes = 95000) {
  if (typeof dataUrl !== 'string' || dataUrl.length > maxBytes) return { ok: false, reason: 'SIZE_OR_TYPE' };
  const match = dataUrl.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/);
  if (!match) return { ok: false, reason: 'FORMAT' };
  const format = match[1];
  const raw = Buffer.from(match[2], 'base64');
  const check = validateBinaryImage(raw, 'image/' + format, maxBytes);
  if (!check.ok) return check;
  return { ok: true, format, byteLength: raw.length };
}

export function validateReferencePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  if (!body.name || !body.cmd || !body.style) return false;
  if (!Array.isArray(body.palette) || !body.palette.every(isValidHex)) return false;
  if (body.image != null) {
    if (typeof body.image !== 'string' || body.image.length > 80000) return false;
    if (!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(body.image)) return false;
  }
  return true;
}

export function sanitizeExternalUrl(raw) {
  try {
    const u = new URL(String(raw || ''));
    if (u.protocol !== 'https:') return null;
    const host = u.hostname.toLowerCase();
    if (host === 'localhost' || host.startsWith('127.') || host.startsWith('10.') || host.startsWith('192.168.') || host === '0.0.0.0') {
      return null;
    }
    return u.href;
  } catch {
    return null;
  }
}

export function containsBase64Image(obj) {
  const s = typeof obj === 'string' ? obj : JSON.stringify(obj || '');
  return /data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{200,}/i.test(s);
}
