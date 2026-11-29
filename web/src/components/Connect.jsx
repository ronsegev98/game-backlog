import Brand from './Brand.jsx';
import { useState } from 'react';
import { getConnection, loadLibrary, saveConnection } from '../store.js';

// First run on each device: connect to your private library repo with a GitHub token.
export default function Connect({ onConnected }) {
  const [repo, setRepo] = useState(getConnection().repo);
  const [token, setToken] = useState('');
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    saveConnection({ repo: repo.trim(), token: token.trim() });
    try {
      await loadLibrary(); // proves the token works before we move on
      onConnected();
    } catch (err) {
      saveConnection({ repo: repo.trim(), token: null });
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="connect">
      <div className="glow" aria-hidden="true"><span /><span /><span /></div>
      <form className="glass connect-card" onSubmit={submit}>
        <Brand />
        <p className="muted">Connect this device to your private library on GitHub. You only do this once per device.</p>
        <label>
          Library repo
          <input value={repo} onChange={(e) => setRepo(e.target.value)} autoCapitalize="off" autoCorrect="off" />
        </label>
        <label>
          GitHub token
          <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" autoComplete="off" />
        </label>
        <p className="muted small">
          The token stays on this device. It only needs access to the library repo, with
          Contents and Actions set to read and write.
        </p>
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy || !token.trim() || !repo.trim()}>{busy ? 'Connecting…' : 'Connect'}</button>
      </form>
    </div>
  );
}
