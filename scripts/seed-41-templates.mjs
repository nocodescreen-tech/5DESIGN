/**
 * 5DESIGN V10 — Owner Seed Script for the 41 Original References
 * Reads local 5DESIGN_41_References_V8.json (never committed to git)
 * and uploads all 41 WebP images to private Supabase Storage + metadata.
 *
 * Usage:
 *   SUPABASE_ACCESS_TOKEN=... SUPABASE_USER_ID=... node scripts/seed-41-templates.mjs
 */
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDbClient, uploadTemplateBinary } from '../src/repositories/supabase.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const accessToken = process.env.SUPABASE_ACCESS_TOKEN;
const userId = process.env.SUPABASE_USER_ID;

if (!accessToken || !userId) {
  console.error('Set SUPABASE_ACCESS_TOKEN and SUPABASE_USER_ID to seed private Supabase Storage.');
  process.exit(1);
}

const catalog = JSON.parse(await readFile(path.join(root, 'public', 'catalog.json'), 'utf8'));
const pack = JSON.parse(await readFile(path.join(root, '5DESIGN_41_References_V8.json'), 'utf8'));
const db = createDbClient(accessToken);

let uploaded = 0;
for (const item of pack.references) {
  const baseRef = catalog.references.find((r) => r.id === item.id);
  if (!baseRef || !item.image?.startsWith('data:image/')) continue;
  const base64 = item.image.split(',')[1];
  const bytes = Buffer.from(base64, 'base64');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const stored = await uploadTemplateBinary(accessToken, userId, item.id, bytes, 'image/webp');
  const { image: _omit, ...metaOnly } = baseRef;
  const row = {
    ...metaOnly,
    id: item.id,
    sha256,
    storagePath: stored.path,
    imageUrl: '/api/v10/storage/templates/' + encodeURIComponent(item.id),
    source: item.source || '5DEV Premium Flyer System V4.1',
    updatedAt: new Date().toISOString(),
  };
  await db('design_user_documents', { on_conflict: 'user_id,namespace,id' }, 'POST', {
    user_id: userId,
    namespace: 'references',
    id: item.id,
    body: row,
    updated_at: row.updatedAt,
  });
  uploaded++;
  console.log(`[${uploaded}/41] Seeded ${item.id} -> ${stored.path}`);
}
console.log(`Done: ${uploaded} templates permanently stored in private Supabase Storage.`);
