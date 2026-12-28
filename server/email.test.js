import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { validateDelivery, buildEmail, sendEmail } from './email.js';

const source = { product: 'A blue cup', platform: 'Instagram', language: 'Arabic' };
const body = () => ({ recipient: 'client@example.com', subject: 'Caption package', entryId: 1, captionIndex: 0, requestId: randomUUID(), source });

test('require one recipient, a saved caption and a one-line subject', () => {
  assert.equal(validateDelivery(body()).recipient, 'client@example.com');
  for (const patch of [{ recipient: '' }, { recipient: 'a@example.com,b@example.com' }, { recipient: 'a@example.com\r\nBcc: b@example.com' }, { subject: 'hello\r\nBcc: x' }, { entryId: -1 }, { captionIndex: 4 }, { requestId: 'invalid' }, { source: {} }]) {
    assert.throws(() => validateDelivery({ ...body(), ...patch }));
  }
});
test('include selected caption, hashtags and original content without HTML execution', () => {
  const delivery = validateDelivery(body());
  const email = buildEmail(delivery, { text: 'قهوة الصباح', hashtags: ['coffee'] });
  assert.match(email.message, /قهوة الصباح/); assert.match(email.message, /#coffee/);
  assert.match(email.message, /A blue cup/); assert.equal(email.attachments[0].fileName, 'caption-and-brief.txt');
  assert.equal(email.attachments[0].mimeType, 'text/plain');
});
test('attach source image with a safe filename', () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/0kAAAAASUVORK5CYII=';
  const delivery = validateDelivery({ ...body(), source: { ...source, imageBase64: png, mediaType: 'image/png', fileName: '../source.png' } });
  const email = buildEmail(delivery, { text: 'Caption', hashtags: [] });
  assert.equal(email.attachments[0].data, png); assert.equal(email.attachments[0].mimeType, 'image/png');
  assert.ok(!email.attachments[0].fileName.includes('/'));
});
test('require a real provider receipt and never automatically retry', async t => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.N8N_EMAIL_WEBHOOK_URL;
  t.after(() => { globalThis.fetch = originalFetch; if (originalUrl === undefined) delete process.env.N8N_EMAIL_WEBHOOK_URL; else process.env.N8N_EMAIL_WEBHOOK_URL = originalUrl; });
  process.env.N8N_EMAIL_WEBHOOK_URL = 'http://127.0.0.1/mock-email';
  let calls = 0;
  globalThis.fetch = async () => { calls++; return new Response(JSON.stringify({ error: 'expired credential' })); };
  await assert.rejects(sendEmail({}), e => e.status === 502); assert.equal(calls, 1);
  globalThis.fetch = async () => new Response(JSON.stringify({ id: 'simulated-receipt' }));
  assert.deepEqual(await sendEmail({}), { messageId: 'simulated-receipt' });
  globalThis.fetch = async () => { throw new Error('connection lost'); };
  await assert.rejects(sendEmail({}), /could not be confirmed/);
});
