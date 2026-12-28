import test from 'node:test';
import assert from 'node:assert/strict';
import { validateInput, buildPrompt, parseCaptions, generateCaptions } from './captions.js';

const brief = { product: 'A blue ceramic cup', includeEmoji: false, includeHashtags: false };
const complete = { captions: Array.from({ length: 4 }, (_, i) => ({ text: `Option ${i + 1}`, hashtags: [] })) };

test('English, Arabic and bilingual briefs are accepted', () => {
  for (const language of ['English', 'Arabic', 'Bilingual']) assert.equal(validateInput({ ...brief, language }).language, language);
  assert.match(buildPrompt(validateInput({ ...brief, language: 'Arabic' })), /Language: Arabic/);
});
test('reject missing context, invalid options and invalid image contents', () => {
  for (const input of [{}, { ...brief, platform: 'invalid' }, { ...brief, product: {} }, { ...brief, includeEmoji: 'false' }, { imageBase64: 'YWJj', mediaType: 'image/png' }, { ...brief, imageBase64: 'YWJj', mediaType: 'image/svg+xml' }]) assert.throws(() => validateInput(input));
});
test('accept actual PNG bytes and reject oversized input', () => {
  const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/0kAAAAASUVORK5CYII=';
  assert.equal(validateInput({ imageBase64: png, mediaType: 'image/png' }).mediaType, 'image/png');
  assert.throws(() => validateInput({ ...brief, imageBase64: Buffer.alloc(11 * 1024 * 1024).toString('base64'), mediaType: 'image/png' }));
});
test('accept complete Gemini JSON and discard internal thinking text', () => {
  const raw = { candidates: [{ content: { parts: [{ thought: true, text: 'private' }, { text: '```json\n' + JSON.stringify(complete) + '\n```' }] } }] };
  assert.deepEqual(parseCaptions(raw, brief), complete.captions);
});
test('reject truncated, missing, malformed or partial model results', () => {
  for (const raw of [{}, { error: 'provider failed' }, { captions: [] }, { captions: [{ text: 'partial', hashtags: [] }] }, { candidates: [{ finishReason: 'MAX_TOKENS' }] }, { captions: Array(4).fill({ text: '', hashtags: [] }) }]) assert.throws(() => parseCaptions(raw, brief));
});
test('honor hashtag and emoji toggles and normalize duplicate tags', () => {
  const raw = { captions: Array(4).fill({ text: 'Hello ☕ #coffee', hashtags: ['#coffee', 'coffee', 'morning drink'] }) };
  assert.equal(parseCaptions(raw, brief)[0].text, 'Hello');
  assert.deepEqual(parseCaptions(raw, { includeHashtags: true, includeEmoji: true })[0].hashtags, ['coffee', 'morning_drink']);
});
test('n8n errors have useful messages and request contains image plus brief', async t => {
  const original = globalThis.fetch;
  t.after(() => { globalThis.fetch = original; });
  for (const [status, expected] of [[404, 503], [500, 502]]) {
    globalThis.fetch = async () => new Response('{}', { status });
    await assert.rejects(generateCaptions(validateInput(brief)), e => e.status === expected);
  }
  globalThis.fetch = async () => { throw new TypeError('offline'); };
  await assert.rejects(generateCaptions(validateInput(brief)), e => e.status === 503);
  globalThis.fetch = async (url, request) => {
    const body = JSON.parse(request.body);
    assert.match(body.request.contents[0].parts[0].text, /blue ceramic cup/);
    assert.equal(body.request.generationConfig.responseMimeType, 'application/json');
    return new Response(JSON.stringify(complete));
  };
  assert.equal((await generateCaptions(validateInput(brief))).length, 4);
});
