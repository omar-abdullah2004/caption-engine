import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';

test('API authentication, generation, validation, persistence and user isolation', async t => {
  const temp = await mkdtemp(path.join(os.tmpdir(), 'caption-test-'));
  let mailCount = 0;
  const mock = http.createServer(async (req, res) => {
    let raw = ''; for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw);
    if (req.url === '/mail') {
      mailCount++;
      assert.equal(body.recipient, 'client@example.com');
      assert.match(body.message, /Test coffee caption 1/);
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify({ id: 'mock-gmail-receipt' }));
      return;
    }
    assert.ok(body.request.contents[0].parts[0].text.includes('coffee'));
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ captions: Array.from({ length: 4 }, (_, i) => ({ text: `Test coffee caption ${i + 1}`, hashtags: [] })) }));
  });
  await new Promise(resolve => mock.listen(0, '127.0.0.1', resolve));
  const portProbe = http.createServer();
  await new Promise(resolve => portProbe.listen(0, '127.0.0.1', resolve));
  const port = portProbe.address().port;
  await new Promise(resolve => portProbe.close(resolve));
  const child = spawn(process.execPath, ['server/index.js'], { cwd: process.cwd(), windowsHide: true,
    env: { ...process.env, PORT: String(port), JWT_SECRET: randomBytes(32).toString('hex'), CAPTION_DB_PATH: path.join(temp, 'test.db'), N8N_WEBHOOK_URL: `http://127.0.0.1:${mock.address().port}`, N8N_EMAIL_WEBHOOK_URL: `http://127.0.0.1:${mock.address().port}/mail` }, stdio: 'pipe' });
  let logs = ''; child.stdout.on('data', data => { logs += data; }); child.stderr.on('data', data => { logs += data; });
  t.after(async () => {
    child.kill();
    if (child.exitCode === null) await new Promise(resolve => child.once('exit', resolve));
    await new Promise(resolve => mock.close(resolve));
    assert.equal(path.dirname(path.resolve(temp)), path.resolve(os.tmpdir()));
    assert.ok(path.basename(temp).startsWith('caption-test-'));
    await rm(temp, { recursive: true, force: true });
  });
  const base = `http://127.0.0.1:${port}/api`;
  let ready = false;
  for (let i = 0; i < 80; i++) {
    try { if ((await fetch(base + '/health')).ok) { ready = true; break; } } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, logs);
  const call = async (route, body, token, method = 'POST') => {
    const res = await fetch(base + route, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: res.status, data: await res.json() };
  };
  assert.equal((await call('/captions/generate', { product: 'coffee' })).status, 401);
  assert.equal((await call('/auth/register', { username: {}, password: '123456' })).status, 400);
  const password = randomBytes(16).toString('hex');
  const a = await call('/auth/register', { username: 'test_owner', password });
  const b = await call('/auth/register', { username: 'test_other', password });
  assert.equal(a.status, 201); assert.equal(b.status, 201);
  assert.equal((await call('/auth/login', { username: 'test_owner', password: 'wrong-password' })).status, 401);
  assert.equal((await call('/auth/login', { username: 'test_owner', password })).status, 200);
  assert.equal((await call('/captions/generate', {}, a.data.token)).status, 400);
  const generated = await call('/captions/generate', { product: 'coffee', language: 'Arabic', includeHashtags: false }, a.data.token);
  assert.equal(generated.status, 200); assert.equal(generated.data.captions.length, 4);
  const history = await call('/captions/history', null, a.data.token, 'GET');
  assert.equal(history.data.pagination.total, 1);
  assert.equal((await call('/captions/history', null, b.data.token, 'GET')).data.pagination.total, 0);
  const id = history.data.captions[0].id;
  const delivery = { entryId: id, captionIndex: 0, recipient: 'client@example.com', subject: 'Caption test', source: { product: 'coffee' }, requestId: randomUUID() };
  assert.equal((await call('/captions/email', delivery, b.data.token)).status, 404);
  assert.equal((await call('/captions/email', { ...delivery, recipient: 'invalid' }, a.data.token)).status, 400);
  const first = await call('/captions/email', delivery, a.data.token);
  assert.equal(first.status, 200); assert.equal(first.data.messageId, 'mock-gmail-receipt');
  const repeated = await call('/captions/email', delivery, a.data.token);
  assert.equal(repeated.status, 200); assert.equal(repeated.data.alreadySent, true); assert.equal(mailCount, 1);
  assert.equal((await call('/captions/email', { ...delivery, subject: 'Changed' }, a.data.token)).status, 409);
  assert.equal((await call(`/captions/history/${id}`, null, b.data.token, 'DELETE')).status, 404);
  assert.equal((await call(`/captions/history/${id}`, null, a.data.token, 'DELETE')).status, 200);
  assert.equal((await call('/captions/history', null, a.data.token, 'GET')).data.pagination.total, 0);
});
