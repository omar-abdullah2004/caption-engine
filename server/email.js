import { CaptionError, validateInput } from './captions.js';

export function validateDelivery(body = {}) {
  const recipient = typeof body.recipient === 'string' ? body.recipient.trim() : '';
  if (recipient.length > 254 || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/.test(recipient) || recipient.split('@')[0].length > 64) {
    throw new CaptionError('Enter one valid recipient email address.');
  }
  if (!Number.isInteger(body.entryId) || body.entryId < 1 || !Number.isInteger(body.captionIndex) || body.captionIndex < 0 || body.captionIndex > 3) throw new CaptionError('Choose a generated caption first.');
  if (typeof body.requestId !== 'string' || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(body.requestId)) throw new CaptionError('Invalid send request. Refresh the page and try again.');
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  if (!subject || subject.length > 180 || /[\r\n]/.test(subject)) throw new CaptionError('Use an email subject between 1 and 180 characters, on one line.');
  return { recipient, subject, entryId: body.entryId, captionIndex: body.captionIndex, requestId: body.requestId, source: validateInput(body.source) };
}

export function buildEmail(delivery, caption) {
  const source = delivery.source;
  const tags = caption.hashtags?.map(h => `#${h}`).join(' ') || '';
  const message = [
    'CAPTION + CONTENT', '', `Format: ${source.contentType}`, `Platform: ${source.platform}`, `Language: ${source.language}`, '',
    'SELECTED CAPTION', caption.text, tags, '', 'CONTENT BRIEF', source.product || 'See the attached source content.',
    source.audience ? `Audience: ${source.audience}` : '', source.goal ? `Goal: ${source.goal}` : '', '',
    source.media.length ? 'Original content is attached. Carousel filenames preserve the selected order.' : 'The caption and written brief are also attached as a text file.',
  ].join('\n');
  const attachments = source.media.map((file, index) => {
    const safe = file.fileName.replace(/[\\/\r\n\x00-\x1f":<>|?*]/g, '_').slice(0, 200);
    const extension = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/webm': 'webm' }[file.mediaType];
    return { data: file.base64, mimeType: file.mediaType, fileName: `${String(index + 1).padStart(2, '0')}-${safe || 'source.' + extension}` };
  });
  if (!attachments.length) attachments.push({ data: Buffer.from(message, 'utf8').toString('base64'), mimeType: 'text/plain', fileName: 'caption-and-brief.txt' });
  return { recipient: delivery.recipient, subject: delivery.subject, message, attachments };
}

export async function sendEmail(payload) {
  const url = process.env.N8N_EMAIL_WEBHOOK_URL;
  if (!url) throw new CaptionError('Email is not configured. Set up the Caption Agent — Email workflow first.', 503);
  let response;
  try {
    response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(75000) });
  } catch {
    throw new CaptionError('Sending could not be confirmed. Check Gmail Sent before trying again.', 502);
  }
  let result;
  try { result = await response.json(); } catch { /* A missing receipt is not proof of sending. */ }
  if (!response.ok || !result?.id || result.error) throw new CaptionError('Gmail did not confirm sending. Check the email workflow and Gmail Sent before trying again.', 502);
  return { messageId: result.id };
}
