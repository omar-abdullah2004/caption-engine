import test from 'node:test';
import assert from 'node:assert/strict';
import { validateInput, buildPrompt, generateCaptions } from './captions.js';
import { validateDelivery, buildEmail } from './email.js';
import { randomUUID } from 'node:crypto';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a/0kAAAAASUVORK5CYII=';
const image = fileName => ({ base64: png, mediaType: 'image/png', fileName });
const video = { base64: Buffer.from([0,0,0,24,...Buffer.from('ftypisom'),0,0,0,0]).toString('base64'), mediaType: 'video/mp4', fileName: 'clip.mp4' };

test('post, carousel and video accept matching inputs and preserve order', () => {
  assert.equal(validateInput({ contentType: 'post', media: [image('cover.png')] }).media.length, 1);
  const carousel = validateInput({ contentType: 'carousel', media: [image('second.png'), image('first.png')] });
  assert.deepEqual(carousel.media.map(f => f.fileName), ['second.png', 'first.png']);
  assert.match(buildPrompt(carousel), /one caption per option for the complete carousel/);
  assert.equal(validateInput({ contentType: 'video', media: [video] }).media[0].mediaType, 'video/mp4');
});
test('reject mismatched formats, too few slides, too many files and aggregate size', () => {
  for (const input of [{ contentType: 'other', product: 'test' }, { contentType: 'carousel', media: [image('one.png')] }, { contentType: 'video', media: [image('one.png')] }, { contentType: 'post', media: [video] }, { contentType: 'carousel', media: Array(11).fill(image('many.png')) }]) assert.throws(() => validateInput(input));
  const large = Buffer.alloc(6 * 1024 * 1024); Buffer.from([137,80,78,71,13,10,26,10]).copy(large);
  assert.throws(() => validateInput({ contentType: 'carousel', media: Array(2).fill({ base64: large.toString('base64'), mediaType: 'image/png' }) }), /combined upload/);
});
test('send all source files as ordered attachments and include format', () => {
  const source = { contentType: 'carousel', media: [image('same.png'), image('same.png')] };
  const delivery = validateDelivery({ recipient: 'client@example.com', subject: 'Carousel', entryId: 1, captionIndex: 0, requestId: randomUUID(), source });
  const email = buildEmail(delivery, { text: 'A single carousel caption', hashtags: [] });
  assert.deepEqual(email.attachments.map(f => f.fileName), ['01-same.png', '02-same.png']);
  assert.match(email.message, /Format: carousel/);
  const clip = buildEmail({ ...delivery, source: validateInput({ contentType: 'video', media: [video] }) }, { text: 'Video caption', hashtags: [] });
  assert.equal(clip.attachments[0].mimeType, 'video/mp4');
});
test('Gemini receives both carousel slides in order and native inline video', async t => {
  const old = globalThis.fetch; t.after(() => { globalThis.fetch = old; });
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = JSON.parse(options.body).request;
    return new Response(JSON.stringify({ captions: Array(4).fill({ text: 'Caption', hashtags: [] }) }));
  };
  await generateCaptions(validateInput({ contentType: 'carousel', media: [image('one.png'), image('two.png')] }));
  assert.equal(sent.contents[0].parts.length, 3);
  await generateCaptions(validateInput({ contentType: 'video', media: [video] }));
  assert.equal(sent.contents[0].parts[1].inlineData.mimeType, 'video/mp4');
  assert.equal(sent.contents[0].parts[1].inlineData.data, video.base64);
});
