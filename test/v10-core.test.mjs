import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidId, isValidHex, validateDataImage, sanitizeExternalUrl, containsBase64Image } from '../src/validation/validators.mjs';
import { createJobState, advanceJobStep, getResumableSteps } from '../src/services/jobs.mjs';
import worker from '../src/vercel/handler.mjs';

test('LOT 01: validators check magic bytes, IDs, hex colors and SSRF URLs', () => {
  assert.ok(isValidId('NIGHTCLUB-001'));
  assert.ok(!isValidId('__proto__'));
  assert.ok(!isValidId('../etc/passwd'));
  assert.ok(isValidHex('#FF7900'));
  assert.ok(!isValidHex('red'));

  const validPng = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=';
  assert.equal(validateDataImage(validPng).ok, true);
  assert.equal(validateDataImage(validPng).format, 'png');

  // Spoofed JPEG header inside PNG data URL
  const spoofedPng = 'data:image/png;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]).toString('base64');
  assert.equal(validateDataImage(spoofedPng).ok, false);
  assert.equal(validateDataImage(spoofedPng).reason, 'MAGIC_PNG');

  assert.equal(sanitizeExternalUrl('https://behance.net/gallery/1'), 'https://behance.net/gallery/1');
  assert.equal(sanitizeExternalUrl('http://localhost:3000/admin'), null);
  assert.equal(sanitizeExternalUrl('https://127.0.0.1/secret'), null);

  assert.equal(containsBase64Image({ report: { image: validPng } }), false); // 1x1 is < 200 chars
  const largeB64 = 'data:image/png;base64,' + 'A'.repeat(250);
  assert.equal(containsBase64Image({ report: { image: largeB64 } }), true);
});

test('LOT 01: resumable job engine tracks partial progress and recovery', () => {
  let job = createJobState('visual_analysis', ['local_metrics', 'global_ai', 'region_1', 'synthesis']);
  assert.equal(job.progress, 0);
  job = advanceJobStep(job, 'local_metrics', { width: 1080, height: 1350 });
  assert.equal(job.progress, 25);
  assert.equal(job.status, 'running');

  job = advanceJobStep(job, 'global_ai', null, 'NVIDIA_NETWORK_OR_TIMEOUT');
  assert.equal(job.status, 'partial');
  assert.deepEqual(getResumableSteps(job), ['global_ai', 'region_1', 'synthesis']);

  job = advanceJobStep(job, 'global_ai', { style: 'editorial' });
  job = advanceJobStep(job, 'region_1', { text: 'OK' });
  job = advanceJobStep(job, 'synthesis', { summary: 'Done' });
  assert.equal(job.status, 'completed');
  assert.equal(job.progress, 100);
  assert.deepEqual(getResumableSteps(job), []);
});

test('LOT 01: /api/v10/visual_reports rejects embedded base64 images', async () => {
  const oldFetch = globalThis.fetch;
  globalThis.fetch = async (input) => {
    if (String(input).includes('/auth/v1/user')) {
      return new Response(JSON.stringify({ id: '11111111-1111-4111-8111-111111111111', email: 'test@example.com' }), { status: 200 });
    }
    return new Response(JSON.stringify([]), { status: 200 });
  };
  try {
    const req = new Request('https://5design.vercel.app/api/v10/visual_reports/rep-1', {
      method: 'PUT',
      headers: {
        Cookie: '__Host-5d_access=test-access',
        Origin: 'https://5design.vercel.app',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Test', image: 'data:image/png;base64,' + 'A'.repeat(250) }),
    });
    const res = await worker.fetch(req, {});
    assert.equal(res.status, 400);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test('LOT 10: V10 modular assets (/styles/v10.css and /modules/v10-ui.mjs) are served', async () => {
  const cssRes = await worker.fetch(new Request('https://5design.vercel.app/styles/v10.css'), {});
  assert.equal(cssRes.status, 200);
  assert.match(cssRes.headers.get('content-type'), /text\/css/);

  const jsRes = await worker.fetch(new Request('https://5design.vercel.app/modules/v10-ui.mjs'), {});
  assert.equal(jsRes.status, 200);
  assert.match(jsRes.headers.get('content-type'), /javascript/);
});
