import { useState } from 'react';
import { PLATFORMS } from '../platforms.js';
import Logo from './Logo.jsx';

// onAdd(titles, platform, ownership) saves the games; covers/times are fetched by the sync job.
export default function AddGame({ onAdd, onClose }) {
  const [mode, setMode] = useState('one'); // 'one' | 'list'
  const [title, setTitle] = useState('');
  const [list, setList] = useState('');
  const [platform, setPlatform] = useState('Switch');
  const [ownership, setOwnership] = useState('physical');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  const titles = mode === 'one'
    ? [title.trim()].filter(Boolean)
    : list.split('\n').map((t) => t.trim()).filter(Boolean);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const { added, skipped } = await onAdd(titles, platform.trim(), ownership);
      // Stay open so you can add the next case from the same pile.
      setNotice(`Added ${added === 1 ? `“${titles[0]}”` : `${added} games`}${skipped ? ` (${skipped} already on the shelf)` : ''}. Cover and details arrive in a minute or two.`);
      setTitle('');
      setList('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <form className="modal glass add-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>Add games</h2>

        <div className="chips">
          <button type="button" className={`chip${mode === 'one' ? ' active' : ''}`} onClick={() => setMode('one')}>One game</button>
          <button type="button" className={`chip${mode === 'list' ? ' active' : ''}`} onClick={() => setMode('list')}>Paste a list</button>
        </div>

        {mode === 'one' ? (
          <input autoFocus placeholder="Metroid Dread" value={title} onChange={(e) => { setTitle(e.target.value); setNotice(null); }} />
        ) : (
          <>
            <textarea
              autoFocus
              rows={8}
              placeholder={'One title per line\nSuper Mario Odyssey\nMetroid Dread\nAnimal Crossing: New Horizons'}
              value={list}
              onChange={(e) => { setList(e.target.value); setNotice(null); }}
            />
            <p className="muted small">
              On Switch, <b>System Settings → Data Management → Manage Software</b> lists everything installed.
            </p>
          </>
        )}

        <div className="chips">
          {Object.keys(PLATFORMS).map((p) => (
            <button type="button" key={p} className={`chip${platform === p ? ' active' : ''}`} onClick={() => setPlatform(p)}>
              <Logo platform={p} size={13} /> {p}
            </button>
          ))}
        </div>
        <div className="chips">
          <button type="button" className={`chip${ownership === 'physical' ? ' active' : ''}`} onClick={() => setOwnership('physical')}>Physical</button>
          <button type="button" className={`chip${ownership === 'digital' ? ' active' : ''}`} onClick={() => setOwnership('digital')}>Digital</button>
        </div>

        {notice && <p className="notice">{notice}</p>}
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={busy || !titles.length}>
          {busy ? 'Saving…' : mode === 'one' ? 'Put it on the shelf' : `Put ${titles.length || ''} on the shelf`}
        </button>
      </form>
    </div>
  );
}
