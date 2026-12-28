import { useState } from 'react';
import { Loader2, AlertTriangle, User, Lock, UserPlus } from 'lucide-react';
import { api } from '../api';

export default function Auth({ onLogin }) {
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      let data;
      if (mode === 'register') {
        data = await api.register(username, password, displayName || username);
      } else {
        data = await api.login(username, password);
      }
      localStorage.setItem('ce_token', data.token);
      onLogin(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const switchMode = () => {
    setMode((m) => (m === 'login' ? 'register' : 'login'));
    setError('');
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="status-line">
          <span className="status-dot" />
          <span className="status-text">STATUS: ONLINE</span>
        </div>

        <h2>CAPTION ENGINE</h2>
        <p className="subtitle">
          {mode === 'login' ? 'Sign in to your account' : 'Create a new account'}
        </p>

        <form onSubmit={handleSubmit}>
          <div className="auth-field">
            <label>USERNAME</label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. omar_dev"
              required
              minLength={3}
              maxLength={30}
              autoFocus
            />
          </div>

          {mode === 'register' && (
            <div className="auth-field">
              <label>DISPLAY NAME</label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Omar (optional)"
              />
            </div>
          )}

          <div className="auth-field">
            <label>PASSWORD</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'login' ? 'Your password' : 'Min. 6 characters'}
              required
              minLength={6}
            />
          </div>

          {error && (
            <div className="auth-error">
              <AlertTriangle size={14} /> {error}
            </div>
          )}

          <button className="auth-submit" type="submit" disabled={loading}>
            {loading ? (
              <><Loader2 size={16} className="spin" /> {mode === 'login' ? 'SIGNING IN…' : 'CREATING ACCOUNT…'}</>
            ) : (
              <>{mode === 'login' ? <User size={16} /> : <UserPlus size={16} />} {mode === 'login' ? 'SIGN IN' : 'CREATE ACCOUNT'}</>
            )}
          </button>
        </form>

        <div className="auth-switch">
          {mode === 'login' ? (
            <>Don't have an account? <button onClick={switchMode}>Create one</button></>
          ) : (
            <>Already have an account? <button onClick={switchMode}>Sign in</button></>
          )}
        </div>
      </div>
    </div>
  );
}
