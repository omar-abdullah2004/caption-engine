import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { getDb, queryAll, queryOne, run } from './db.js';
import { generateToken, authMiddleware } from './auth.js';

import { validateInput, generateCaptions, CaptionError } from './captions.js';
import { validateDelivery, buildEmail, sendEmail } from './email.js';
import { createHash } from 'node:crypto';

const router = Router();

// ── Auth Routes ──────────────────────────────────────────────

router.post('/auth/register', async (req, res) => {
  const { username, password, displayName } = req.body;

  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }
  if (username.length < 3 || username.length > 30) {
    return res.status(400).json({ error: 'Username must be 3-30 characters' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  if (!/^[a-zA-Z0-9_]+$/.test(username)) {
    return res.status(400).json({ error: 'Username can only contain letters, numbers, and underscores' });
  }

  await getDb();
  const existing = queryOne('SELECT id FROM users WHERE username = ?', [username]);
  if (existing) {
    return res.status(409).json({ error: 'Username already taken' });
  }

  const hash = bcrypt.hashSync(password, 12);
  const result = run(
    'INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)',
    [username, hash, (typeof displayName === 'string' ? displayName.trim().slice(0, 80) : '') || username]
  );

  const token = generateToken(result.lastInsertRowid);
  res.status(201).json({
    token,
    user: { id: result.lastInsertRowid, username, displayName: (typeof displayName === 'string' ? displayName.trim().slice(0, 80) : '') || username },
  });
});

router.post('/auth/login', async (req, res) => {
  const { username, password } = req.body;

  if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) {
    return res.status(400).json({ error: 'Username and password are required' });
  }

  await getDb();
  const user = queryOne('SELECT * FROM users WHERE username = ?', [username]);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }

  const token = generateToken(user.id);
  res.json({
    token,
    user: { id: user.id, username: user.username, displayName: user.display_name },
  });
});

router.get('/auth/me', authMiddleware, async (req, res) => {
  await getDb();
  const user = queryOne('SELECT id, username, display_name, created_at FROM users WHERE id = ?', [req.userId]);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json({ user: { id: user.id, username: user.username, displayName: user.display_name } });
});

// ── Caption Proxy Routes (authenticated) ─────────────────────

router.post('/captions/generate', authMiddleware, async (req, res) => {
  const controller = new AbortController();
  res.on('close', () => { if (!res.writableEnded) controller.abort(); });
  try {
    const input = validateInput(req.body);
    const captions = await generateCaptions(input, controller.signal);
    if (controller.signal.aborted) return;
    await getDb();
    const saved = run('INSERT INTO captions (user_id, platform, tone, length, include_hashtags, include_emoji, results, image_filename, content_type, media_manifest) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [req.userId, input.platform, input.tone, input.length, input.includeHashtags ? 1 : 0, input.includeEmoji ? 1 : 0, JSON.stringify(captions), input.media[0]?.fileName || null, input.contentType, JSON.stringify(input.media.map(file => ({ fileName: file.fileName, mediaType: file.mediaType })))]);
    res.json({ captions, entryId: saved.lastInsertRowid });
  } catch (error) {
    if (controller.signal.aborted) return;
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Generation failed. Please try again.' });
  }
});

// ── History Routes ───────────────────────────────────────────

// Email is a separate action. A provider receipt is required to mark it sent.
router.post('/captions/email', authMiddleware, async (req, res) => {
  let delivery;
  let attempted = false;
  try {
    delivery = validateDelivery(req.body);
    await getDb();
    const row = queryOne('SELECT * FROM captions WHERE id = ? AND user_id = ?', [delivery.entryId, req.userId]);
    if (!row) throw new CaptionError('This caption was not found in your history.', 404);
    const caption = JSON.parse(row.results)[delivery.captionIndex];
    if (!caption) throw new CaptionError('Choose a valid caption.');
    const payload = buildEmail(delivery, caption);
    const fingerprint = createHash('sha256').update(JSON.stringify(payload)).digest('hex');
    const existing = queryOne('SELECT * FROM email_deliveries WHERE user_id = ? AND request_id = ?', [req.userId, delivery.requestId]);
    if (existing) {
      if (existing.fingerprint !== fingerprint) throw new CaptionError('This send request changed. Prepare a new email.', 409);
      if (existing.state === 'sent') return res.json({ recipient: existing.recipient, messageId: existing.message_id, alreadySent: true });
      throw new CaptionError('This email is processing or its status is uncertain. Check Gmail Sent before starting another send.', 409);
    }
    if (!process.env.N8N_EMAIL_WEBHOOK_URL) throw new CaptionError('The email workflow is not configured.', 503);
    run('INSERT INTO email_deliveries (user_id, request_id, fingerprint, recipient, state) VALUES (?, ?, ?, ?, ?)', [req.userId, delivery.requestId, fingerprint, delivery.recipient, 'sending']);
    attempted = true;
    const receipt = await sendEmail(payload);
    run('UPDATE email_deliveries SET state = ?, message_id = ? WHERE user_id = ? AND request_id = ?', ['sent', receipt.messageId, req.userId, delivery.requestId]);
    res.json({ recipient: delivery.recipient, messageId: receipt.messageId });
  } catch (error) {
    if (attempted) run('UPDATE email_deliveries SET state = ? WHERE user_id = ? AND request_id = ?', ['uncertain', req.userId, delivery.requestId]);
    res.status(error.status || 500).json({ error: error.status ? error.message : 'Sending could not be confirmed. Check Gmail Sent before trying again.' });
  }
});

router.get('/captions/history', authMiddleware, async (req, res) => {
  await getDb();
  const page = Math.max(1, parseInt(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
  const offset = (page - 1) * limit;

  const totalRow = queryOne('SELECT COUNT(*) as count FROM captions WHERE user_id = ?', [req.userId]);
  const total = totalRow?.count || 0;
  const rows = queryAll(
    'SELECT * FROM captions WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?',
    [req.userId, limit, offset]
  );

  res.json({
    captions: rows.map((r) => ({
      id: r.id,
      platform: r.platform,
      tone: r.tone,
      length: r.length,
      includeHashtags: !!r.include_hashtags,
      includeEmoji: !!r.include_emoji,
      results: JSON.parse(r.results),
      imageFilename: r.image_filename,
      contentType: r.content_type || 'post',
      media: r.media_manifest ? JSON.parse(r.media_manifest) : [],
      createdAt: r.created_at,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
});

router.delete('/captions/history/:id', authMiddleware, async (req, res) => {
  await getDb();
  const result = run('DELETE FROM captions WHERE id = ? AND user_id = ?', [req.params.id, req.userId]);
  if (result.changes === 0) return res.status(404).json({ error: 'Not found' });
  res.json({ success: true });
});

export default router;
