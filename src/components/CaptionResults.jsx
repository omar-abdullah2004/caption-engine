import { useState, useEffect } from 'react';
import { Copy, Check, Loader2 } from 'lucide-react';

export default function CaptionResults({ captions, loading, onRegenerate }) {
  const [copiedIndex, setCopiedIndex] = useState(null);

  // Reset copied state when captions change
  useEffect(() => {
    setCopiedIndex(null);
  }, [captions]);

  const copyCaption = (caption, idx) => {
    const hashtagStr = caption.hashtags?.length
      ? '\n\n' + caption.hashtags.map((h) => `#${String(h).replace(/^#/, '')}`).join(' ')
      : '';
    navigator.clipboard.writeText(caption.text + hashtagStr).then(() => {
      setCopiedIndex(idx);
      setTimeout(() => setCopiedIndex((cur) => (cur === idx ? null : cur)), 1400);
    }).catch(() => { setCopiedIndex(null); alert('Could not copy. Select the caption text and copy it manually.'); });
  };

  if (loading) {
    return (
      <div className="scan-state">
        <div className="scan-bar" />
        <p>ANALYZING FRAME…</p>
      </div>
    );
  }

  if (!captions || captions.length === 0) {
    return (
      <div className="empty-state">
        <Loader2 size={18} />
        <p>Generated captions will appear here.</p>
      </div>
    );
  }

  return (
    <div className="results-grid">
      {captions.map((c, idx) => (
        <div key={idx} className={`result-card ${copiedIndex === idx ? 'flash' : ''}`}>
          <div className="result-top">
            <span className="tag">RESULT_{String(idx + 1).padStart(2, '0')}</span>
            <span>{(c.text || '').length} CH</span>
          </div>
          <p className="result-text" dir="auto">{c.text}</p>
          {c.hashtags?.length > 0 && (
            <div className="tag-row">
              {c.hashtags.map((h, i) => (
                <span key={i} className="tag-chip">#{String(h).replace(/^#/, '')}</span>
              ))}
            </div>
          )}
          <button className="copy-btn" onClick={() => copyCaption(c, idx)}>
            {copiedIndex === idx ? <><Check size={13} /> Copied</> : <><Copy size={13} /> Copy</>}
          </button>
        </div>
      ))}
    </div>
  );
}
