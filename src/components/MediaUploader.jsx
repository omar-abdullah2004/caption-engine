import { useEffect, useRef, useState } from 'react';
import { Upload, ArrowUp, ArrowDown, X, AlertTriangle } from 'lucide-react';

const LIMIT = 10 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export default function MediaUploader({ contentType, media, onChange, disabled }) {
  const input = useRef(null);
  const revision = useRef(0);
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  useEffect(() => () => { revision.current++; }, []);
  const add = async files => {
    if (disabled || reading || !files.length) return;
    const chosen = Array.from(files);
    const allowed = contentType === 'video' ? ['video/mp4', 'video/webm'] : IMAGE_TYPES;
    if (chosen.some(file => !allowed.includes(file.type))) { setError(contentType === 'video' ? 'Use an MP4 or WebM video.' : 'Use JPG, PNG or WebP images.'); return; }
    const next = contentType === 'carousel' ? [...media, ...chosen] : chosen;
    if ((contentType !== 'carousel' && next.length !== 1) || next.length > 10) { setError(contentType === 'carousel' ? 'A carousel accepts 2–10 images.' : 'Choose one file for this format.'); return; }
    if (next.reduce((sum, file) => sum + (file.size || 0), 0) > LIMIT) { setError('Maximum combined upload is 10 MB. Compress your images or video and try again.'); return; }
    const current = ++revision.current;
    setReading(true); setError('');
    try {
      const loaded = await Promise.all(chosen.map(file => new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve({ base64: String(reader.result).split(',')[1], preview: reader.result, mediaType: file.type, fileName: file.name, size: file.size });
        reader.onerror = () => reject(new Error('Could not read the selected file.'));
        reader.readAsDataURL(file);
      })));
      if (current === revision.current) onChange(contentType === 'carousel' ? [...media, ...loaded] : loaded);
    } catch (e) { setError(e.message); }
    finally { setReading(false); if (input.current) input.current.value = ''; }
  };
  const reorder = (index, direction) => {
    const changed = [...media]; [changed[index], changed[index + direction]] = [changed[index + direction], changed[index]]; onChange(changed);
  };
  return <div className="media-uploader">
    <button type="button" className="input-frame media-drop" disabled={disabled || reading} onClick={() => input.current?.click()}
      onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); add(e.dataTransfer.files); }}>
      <Upload size={26} /><strong>{reading ? 'READING FILES…' : contentType === 'carousel' ? 'ADD CAROUSEL IMAGES' : contentType === 'video' ? 'UPLOAD VIDEO' : 'UPLOAD POST IMAGE'}</strong>
      <span>{contentType === 'carousel' ? '2–10 images · arrange them below' : contentType === 'video' ? 'MP4 or WebM · short clips recommended' : 'One image, or use a written brief'}</span>
      <small>10 MB combined upload limit</small>
    </button>
    <input ref={input} type="file" aria-label="Choose content files" accept={contentType === 'video' ? 'video/mp4,video/webm' : IMAGE_TYPES.join(',')} multiple={contentType === 'carousel'} hidden onChange={e => add(e.target.files)} />
    {!!media.length && <div className="media-grid">{media.map((file, index) => <div className="media-item" key={`${file.fileName}-${index}`}>
      {contentType === 'video' ? <video src={file.preview} controls preload="metadata" aria-label={file.fileName} /> : <img src={file.preview} alt={`Slide ${index + 1}: ${file.fileName}`} />}
      <span>{index + 1}. {file.fileName}</span>
      <div className="media-actions">
        {contentType === 'carousel' && <><button type="button" aria-label={`Move slide ${index + 1} earlier`} disabled={disabled || index === 0} onClick={() => reorder(index, -1)}><ArrowUp size={14} /></button><button type="button" aria-label={`Move slide ${index + 1} later`} disabled={disabled || index === media.length - 1} onClick={() => reorder(index, 1)}><ArrowDown size={14} /></button></>}
        <button type="button" aria-label={`Remove file ${index + 1}`} disabled={disabled} onClick={() => onChange(media.filter((_, i) => i !== index))}><X size={14} /> Remove</button>
      </div>
    </div>)}</div>}
    {error && <p className="error-panel" role="alert"><AlertTriangle size={14} />{error}</p>}
  </div>;
}
