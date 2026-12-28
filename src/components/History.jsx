import { useState, useEffect, useCallback } from 'react';
import { Clock, Copy, Check, Trash2, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { api } from '../api';

export default function History() {
  const [history, setHistory] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [copiedKey, setCopiedKey] = useState(null);
  const [error, setError] = useState('');

  const loadHistory = useCallback(async (page = 1) => {
    setLoading(true);
    setError('');
    try {
      const data = await api.history(page, 10);
      setHistory(data.captions);
      setPagination(data.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadHistory(1); }, [loadHistory]);

  const handleDelete = async (id) => {
    if (!confirm('Delete this entry from your history?')) return;
    try {
      await api.deleteHistory(id);
      await loadHistory(history.length === 1 && pagination.page > 1 ? pagination.page - 1 : pagination.page);
    } catch (err) {
      alert(err.message);
    }
  };

  const copyCaption = (text, hashtags, key) => {
    const hashtagStr = hashtags?.length
      ? '\n\n' + hashtags.map((h) => `#${String(h).replace(/^#/, '')}`).join(' ')
      : '';
    navigator.clipboard.writeText(text + hashtagStr).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1400);
    });
  };

  const formatDate = (dateStr) => {
    const d = new Date(dateStr.replace(' ', 'T') + (/[zZ]|[+-]\d{2}:\d{2}$/.test(dateStr) ? '' : 'Z'));
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="history-page">
      <div className="history-header">
        <h2>CAPTION HISTORY</h2>
        <p>Browse and manage your previously generated captions.</p>
      </div>

      {error && (
        <div className="error-panel" style={{ marginBottom: 16 }}><AlertTriangle size={14} /> {error}</div>
      )}

      {loading ? (
        <div className="scan-state">
          <div className="scan-bar" />
          <p>LOADING HISTORY…</p>
        </div>
      ) : history.length === 0 ? (
        <div className="empty-state">
          <Clock size={18} />
          <p>No caption history yet. Generate your first caption!</p>
        </div>
      ) : (
        <>
          <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: 'var(--muted-light)', letterSpacing: 1, marginBottom: 16 }}>
            {pagination.total} TOTAL ENTRIES
          </div>

          <div className="history-list">
            {history.map((entry) => (
              <div key={entry.id} className="history-card">
                <div className="history-card-header">
                  <div className="history-meta">
                    <span className="history-badge">{entry.platform}</span>
                    <span className="history-badge">{entry.contentType || "post"}</span>
                    <span className="history-badge tone">{entry.tone}</span>
                    <span className="history-badge">{entry.length}</span>
                    <span className="history-date">{formatDate(entry.createdAt)}</span>
                  </div>
                  <button className="history-delete" onClick={() => handleDelete(entry.id)}>
                    <Trash2 size={11} /> Delete
                  </button>
                </div>
                <div className="history-captions">
                  {entry.results.map((c, i) => {
                    const key = `${entry.id}-${i}`;
                    return (
                      <div key={i} className="history-caption-item">
                        <div className="hc-text" dir="auto">{c.text}</div>
                        {c.hashtags?.length > 0 && (
                          <div className="hc-tags">
                            {c.hashtags.map((h, j) => (
                              <span key={j} className="hc-tag">#{String(h).replace(/^#/, '')}</span>
                            ))}
                          </div>
                        )}
                        <button className="copy-btn" onClick={() => copyCaption(c.text, c.hashtags, key)}>
                          {copiedKey === key ? <><Check size={12} /> Copied</> : <><Copy size={12} /> Copy</>}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {pagination.pages > 1 && (
            <div className="history-pagination">
              <button className="page-btn" disabled={pagination.page <= 1} onClick={() => loadHistory(pagination.page - 1)}>
                <ChevronLeft size={14} /> Prev
              </button>
              {Array.from({ length: pagination.pages }, (_, i) => i + 1).map((p) => (
                <button key={p} className={`page-btn ${p === pagination.page ? 'active' : ''}`} onClick={() => loadHistory(p)}>
                  {p}
                </button>
              ))}
              <button className="page-btn" disabled={pagination.page >= pagination.pages} onClick={() => loadHistory(pagination.page + 1)}>
                Next <ChevronRight size={14} />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
