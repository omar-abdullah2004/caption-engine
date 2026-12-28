import { useState, useEffect } from 'react';
import { Sparkles, Clock, LogOut } from 'lucide-react';
import Auth from './components/Auth';
import CaptionEngine from './components/CaptionEngine';
import History from './components/History';
import { api } from './api';

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState('engine'); // 'engine' | 'history'

  // Check for existing token on mount
  useEffect(() => {
    const token = localStorage.getItem('ce_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.me()
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem('ce_token'))
      .finally(() => setLoading(false));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('ce_token');
    setUser(null);
    setPage('engine');
  };

  if (loading) {
    return (
      <div className="auth-page">
        <div className="auth-card" style={{ textAlign: 'center', padding: '48px 28px' }}>
          <div className="status-line" style={{ justifyContent: 'center' }}>
            <span className="status-dot" />
          </div>
          <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, letterSpacing: 1, color: 'var(--muted)' }}>
            LOADING…
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <Auth onLogin={setUser} />;
  }

  return (
    <>
      <nav className="top-nav">
        <div className="nav-brand">CAPTION ENGINE</div>
        <div className="nav-links">
          <button
            className={`nav-link ${page === 'engine' ? 'active' : ''}`}
            onClick={() => setPage('engine')}
          >
            <Sparkles size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            Generate
          </button>
          <button
            className={`nav-link ${page === 'history' ? 'active' : ''}`}
            onClick={() => setPage('history')}
          >
            <Clock size={13} style={{ marginRight: 4, verticalAlign: 'middle' }} />
            History
          </button>
        </div>
        <div className="nav-user">
          <span className="nav-username">{user.displayName || user.username}</span>
          <button className="nav-logout" onClick={handleLogout}>
            <LogOut size={12} style={{ marginRight: 3, verticalAlign: 'middle' }} />
            Logout
          </button>
        </div>
      </nav>

      {page === 'engine' && <CaptionEngine />}
      {page === 'history' && <History />}
    </>
  );
}
