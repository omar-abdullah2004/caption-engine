import { CaptionError } from './errors.js';
export const MAX_MEDIA_BYTES = 10 * 1024 * 1024;
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const VIDEO_TYPES = ['video/mp4', 'video/webm'];

export function validateMedia(body) {
  const contentType = body.contentType || 'post';
  if (!['post', 'carousel', 'video'].includes(contentType)) throw new CaptionError('Choose Post, Carousel or Video.');
  const raw = body.media ?? (body.imageBase64 ? [{ base64: body.imageBase64, mediaType: body.mediaType, fileName: body.fileName }] : []);
  if (!Array.isArray(raw) || raw.length > 10) throw new CaptionError('Upload up to 10 images for a carousel.');
  if (contentType === 'carousel' && raw.length < 2) throw new CaptionError('A carousel needs 2–10 images.');
  if (contentType === 'video' && raw.length !== 1) throw new CaptionError('Upload one MP4 or WebM video.');
  if (contentType === 'post' && raw.length > 1) throw new CaptionError('A post accepts one image. Choose Carousel for multiple images.');
  let total = 0;
  const media = raw.map((file, index) => {
    if (!file || typeof file !== 'object') throw new CaptionError('Invalid media item.');
    const allowed = contentType === 'video' ? VIDEO_TYPES : IMAGE_TYPES;
    if (!allowed.includes(file.mediaType)) throw new CaptionError(contentType === 'video' ? 'Use an MP4 or WebM video.' : 'Use JPG, PNG or WebP images.');
    if (typeof file.base64 !== 'string' || file.base64.length > Math.ceil(MAX_MEDIA_BYTES / 3) * 4 || file.base64.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.base64)) throw new CaptionError('Invalid or oversized media data. Maximum combined upload is 10 MB.');
    const bytes = Buffer.from(file.base64, 'base64');
    total += bytes.length;
    if (total > MAX_MEDIA_BYTES) throw new CaptionError('The combined upload exceeds 10 MB. Compress the files or choose a smaller video.');
    const matches = file.mediaType === 'image/png' ? bytes.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : file.mediaType === 'image/jpeg' ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
      : file.mediaType === 'image/webp' ? bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
      : file.mediaType === 'video/mp4' ? bytes.toString('ascii', 4, 8) === 'ftyp'
      : bytes.subarray(0, 4).equals(Buffer.from([0x1a,0x45,0xdf,0xa3]));
    if (!matches) throw new CaptionError(`File ${index + 1} does not match its declared file type.`);
    if (file.fileName != null && (typeof file.fileName !== 'string' || file.fileName.length > 255)) throw new CaptionError('Invalid filename.');
    return { base64: file.base64, mediaType: file.mediaType, fileName: (file.fileName || `content-${index + 1}`).trim() };
  });
  return { contentType, media };
}
