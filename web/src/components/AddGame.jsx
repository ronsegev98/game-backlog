import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { PLATFORMS } from '../platforms.js';

export default function AddGame({ igdbEnabled, onAdded, onClose }) {
  const [mode, setMode] = useState('one'); // 'one' | 'list'
  const [title, setTitle] = useState('');
  const [list, setList] = useState('');
  const [picked, setPicked] = useState(null); // IGDB result the user clicked
  const [results, setResults] = useState([]);
  const [platform, setPlatform] = useState('Switch');
  const [ownership, setOwnership] = useState('physical');
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  // Search IGDB 400ms after the user stops typing.
  useEffect(() => {
    if (!igdbEnabled || picked || title.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => api.search(title).then(setResults).catch((e) => setError(e.message)), 400);
    return () => clearTimeout(t);
  }, [title, picked, igdbEnabled]);

  const titles = list.split('\n').map((t) => t.trim()).filter(Boolean);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    try {
      if (mode === 'one') {
        await api.add({ title, platform, ownership, igdb_id: picked?.igdb_id, cover_url: picked?.cover_url });
        // Stay open so you can add the next case from the same pile.
        setNotice(`Added “${title}” ✓`);
        setTitle('');
        setPicked(null);
      } else {
        const { added, skipped } = await api.addMany({ titles, platform, ownership });
        setNotice(`Added ${added} games${skipped ? ` (${skipped} already on the shelf)` : ''} ✓ — covers & times are loading.`);
        setList('');
      }
      onAdded();
    } catch (err) {
      setError(err.message);
    }
  }

  const canSubmit = platform.trim() && (mode === 'one' ? title.trim() : titles.length);

  return (
    <div className="backdrop" onClick={onClose}>
      <form className="modal add-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>Add games</h2>

        <div className="chips">
          <button type="button" className={`chip${mode === 'one' ? ' active' : ''}`} onClick={() => setMode('one')}>One game</button>
          <button type="button" className={`chip${mode === 'list' ? ' active' : ''}`} onClick={() => setMode('list')}>Paste a list</button>
        </div>

        <div className="edit-row">
          <label>
            Platform
            <input list="add-platforms" value={platform} onChange={(e) => setPlatform(e.target.value)} />
            <datalist id="add-platforms">
              {Object.keys(PLATFORMS).map((p) => <option key={p} value={p} />)}
            </datalist>
          </label>
          <label>
            Copy
            <select value={ownership} onChange={(e) => setOwnership(e.target.value)}>
              <option value="physical">Physical</option>
              <option value="digital">Digital</option>
            </select>
          </label>
        </div>

        {mode === 'one' ? (
          <>
            <input
              autoFocus
              placeholder="Game title…"
              value={title}
              onChange={(e) => { setTitle(e.target.value); setPicked(null); setNotice(null); }}
            />
            {!igdbEnabled && (
              <p className="muted small">Tip: add IGDB keys to <code>.env</code> to search with cover art.</p>
            )}
            {results.length > 0 && (
              <div className="search-results">
                {results.map((r) => (
                  <button
                    type="button"
                    key={r.igdb_id}
                    className="result"
                    onClick={() => { setPicked(r); setTitle(r.title); setResults([]); }}
                  >
                    {r.cover_url ? <img src={r.cover_url} alt="" /> : <div className="no-cover small" />}
                    <span>
                      {r.title} {r.release_year && <span className="muted">({r.release_year})</span>}
                      <small className="muted">{r.platforms.join(', ')}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
            {picked?.cover_url && <img className="picked-cover" src={picked.cover_url} alt="" />}
          </>
        ) : (
          <>
            <textarea
              autoFocus
              rows={9}
              placeholder={'One title per line, e.g.\nSuper Mario Odyssey\nMetroid Dread\nAnimal Crossing: New Horizons'}
              value={list}
              onChange={(e) => { setList(e.target.value); setNotice(null); }}
            />
            <p className="muted small">
              Tip: on Switch, open <b>System Settings → Data Management → Manage Software</b> to see everything installed,
              or snap a photo of your shelf and type the spines. Covers and times are matched automatically.
            </p>
          </>
        )}

        {notice && <p className="notice">{notice}</p>}
        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={!canSubmit}>
          {mode === 'one' ? 'Put it on the shelf' : `Put ${titles.length || ''} on the shelf`}
        </button>
      </form>
    </div>
  );
}
