/**
 * 5DESIGN V10 — Temporary Image Lab Lifecycle Manager (LOT 03)
 * Strict separation from permanent Template Vault.
 * Lifecycle: TEMP_UPLOAD -> ANALYSIS -> REPORT_EXTRACTION -> SAVE_CONFIRM -> SOURCE_RELEASE
 */

export const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
export const MAX_TEMP_FILE_BYTES = 25 * 1024 * 1024; // 25 MB

export function detectMagicFormat(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 12) return null;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) return 'image/png';
  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  // WebP: RIFF....WEBP
  if (
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) return 'image/webp';
  return null;
}

export function validateTempImageFile(meta, headerBytes) {
  if (!meta || typeof meta.size !== 'number' || meta.size <= 0) {
    return { ok: false, error: 'Fichier vide ou invalide.' };
  }
  if (meta.size > MAX_TEMP_FILE_BYTES) {
    return { ok: false, error: 'Image trop volumineuse (max 25 Mo).' };
  }
  if (!ALLOWED_MIME_TYPES.has(meta.type)) {
    return { ok: false, error: 'Format non supporté. Utilisez PNG, JPEG ou WebP.' };
  }
  const actual = detectMagicFormat(headerBytes);
  if (!actual) {
    return { ok: false, error: 'Contenu binaire non reconnu comme PNG, JPEG ou WebP.' };
  }
  if (actual !== meta.type) {
    return { ok: false, error: `Incohérence de format détectée (${meta.type} déclaré, ${actual} réel).` };
  }
  return { ok: true, format: actual };
}

export function createTempLabSession() {
  return {
    status: 'empty', // empty | loaded | analyzing | analyzed_unsaved | saved_and_released | error
    fileName: null,
    fileSize: 0,
    format: null,
    width: 0,
    height: 0,
    objectUrl: null,
    bitmap: null,
    localMetrics: null,
    job: null,
    report: null,
    reportSaved: false,
    privacyNoticeAccepted: false,
    error: null,
  };
}

export function releaseTempLabResources(session, revokeFn = (u) => globalThis.URL?.revokeObjectURL?.(u)) {
  if (session.objectUrl) {
    try { revokeFn(session.objectUrl); } catch { /* ignore */ }
  }
  if (session.bitmap && typeof session.bitmap.close === 'function') {
    try { session.bitmap.close(); } catch { /* ignore */ }
  }
  return {
    ...session,
    objectUrl: null,
    bitmap: null,
    status: session.reportSaved ? 'saved_and_released' : 'empty',
  };
}
