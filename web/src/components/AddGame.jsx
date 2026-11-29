import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { PLATFORMS } from '../platforms.js';

export default function AddGame({ igdbEnabled, onAdd, onClose }) {
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState(null); // IGDB result the user clicked
  const [results, setResults] = useState([]);
  const [platform, setPlatform] = useState('Switch');
  const [ownership, setOwnership] = useState('physical');
  const [error, setError] = useState(null);

  // Search IGDB 400ms after the user stops typing.
  useEffect(() => {
    if (!igdbEnabled || picked || title.trim().length < 2) {
      setResults([]);
      return;
    }
    const t = setTimeout(() => api.search(title).then(setResults).catch((e) => setError(e.message)), 400);
    return () => clearTimeout(t);
  }, [title, picked, igdbEnabled]);

  async function submit(e) {
    e.preventDefault();
    try {
      await onAdd({
        title, platform, ownership,
        igdb_id: picked?.igdb_id, cover_url: picked?.cover_url,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="backdrop" onClick={onClose}>
      <form className="modal add-modal" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <button type="button" className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>Add a game</h2>
        <input
          autoFocus
          placeholder="Game title…"
          value={title}
          onChange={(e) => { setTitle(e.target.value); setPicked(null); }}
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

        {error && <p className="error">{error}</p>}
        <button className="primary" disabled={!title.trim() || !platform.trim()}>Put it on the shelf</button>
      </form>
    </div>
  );
}
