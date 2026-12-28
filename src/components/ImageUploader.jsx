import { useRef, useState, useCallback } from 'react';
import { ScanLine, ImagePlus, AlertTriangle } from 'lucide-react';

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export default function ImageUploader({ onImage }) {
  const [preview, setPreview] = useState(null);
  const [fileName, setFileName] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);

  const handleFile = useCallback((file) => {
    if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('That file is not an image. Try a JPG, PNG, or WebP.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError(`File too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Max is 10 MB.`);
      return;
    }
    setError('');
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      setPreview(result);
      onImage({
        preview: result,
        base64: String(result).split(',')[1],
        mediaType: file.type,
        fileName: file.name,
      });
    };
    reader.onerror = () => setError('Could not read that file.');
    reader.readAsDataURL(file);
  }, [onImage]);

  const onDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    handleFile(e.dataTransfer.files?.[0]);
  };

  const onFileChange = (e) => {
    handleFile(e.target.files?.[0]);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      fileInputRef.current?.click();
    }
  };

  return (
    <>
      <div
        className={`input-frame ${dragOver ? 'drag-over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileInputRef.current?.click()}
        aria-label="Upload an image"
        role="button"
        tabIndex={0}
        onKeyDown={handleKeyDown}
      >
        {preview ? (
          <img src={preview} alt="Uploaded" className="preview-image" />
        ) : (
          <div className="placeholder-content">
            <ScanLine size={26} strokeWidth={1.5} />
            <span className="ph-title">AWAITING UPLOAD</span>
            <span className="ph-sub">drag & drop or click to browse</span>
          </div>
        )}
      </div>
      <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onFileChange} style={{ display: 'none' }} />
      {preview && <button className="ghost-btn" onClick={() => { setPreview(null); setFileName(''); setError(''); if (fileInputRef.current) fileInputRef.current.value = ''; onImage(null); }}>Remove image</button>}
      {fileName && <div className="file-chip"><ImagePlus size={12} /> {fileName}</div>}
      {error && <div className="error-panel" style={{ marginTop: 12 }}><AlertTriangle size={14} /> {error}</div>}
    </>
  );
}
