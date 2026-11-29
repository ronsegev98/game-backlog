import { useEffect, useMemo, useState } from 'react';
import { PLATFORMS } from '../platforms.js';
import { loadCatalog } from '../store.js';
import { coverUrl, prepareCatalog, searchCatalog, titleFor } from '../catalog.js';
import Logo from './Logo.jsx';
import ListReview, { matchLines, rowsToEntries } from './ListReview.jsx';

// onAdd(entries, platform, ownership) saves the games; each entry is { title, igdb_id?, cover_url? }.
// Picking an autocomplete result saves its exact IGDB id, so the sync job can't mismatch it.
export default function AddGame({ onAdd, onClose }) {
  const [mode, setMode] = useState('one'); // 'one' | 'list'
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState(null); // catalog result you chose
  const [list, setList] = useState('');
  const [review, setReview] = useState(null); // matched rows for a pasted list, before adding
  const [platform, setPlatform] = useState('Switch');
  const [ownership, setOwnership] = useState('physical');
  const [catalog, setCatalog] = useState(undefined); // undefined = loading, null = not built yet
  const [active, setActive] = useState(0); // highlighted dropdown row (keyboard)
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    loadCatalog().then((c) => setCatalog(c && prepareCatalog(c))).catch(() => setCatalog(null));
  }, []);

  const suggestions = useMemo(
    () => (catalog && !picked ? searchCatalog(catalog, title, platform) : []),
    [catalog, picked, title, platform],
  );

  function pick(r) {
    setPicked(r);
    setTitle(titleFor(r));
    // Switch to a system the game is actually on (e.g. Switch -> Switch 2 for a Switch 2-only game).
    const onSystem = r.systems.find((s) => PLATFORMS[s]);
    if (!r.systems.includes(platform) && onSystem) setPlatform(onSystem);
  }

  function onKeyDown(e) {
    if (!suggestions.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, suggestions.length - 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    if (e.key === 'Enter') { e.preventDefault(); pick(suggestions[active]); }
    if (e.key === 'Escape') { e.preventDefault(); setTitle(title.trim()); setPicked(null); setActive(-1); }
  }

  const lines = list.split('\n').map((t) => t.trim()).filter(Boolean);
  // A pasted list goes through a review step first (when the catalog is available).
  const needsReview = mode === 'list' && !review && catalog;
  const entries = mode === 'one'
    ? (title.trim() ? [{ title: title.trim(), igdb_id: picked?.id, cover_url: coverUrl(picked?.cover) ?? undefined }] : [])
    : review ? rowsToEntries(review, platform) : lines.map((t) => ({ title: t }));

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (needsReview) {
      setReview(matchLines(catalog, lines, platform));
      return;
    }
    setBusy(true);
    try {
      const { added, skipped } = await onAdd(entries, platform, ownership);
      // Stay open so you can add the next case from the same pile.
      setNotice(`Added ${added === 1 ? `“${entries[0].title}”` : `${added} games`}${skipped ? ` (${skipped} already on the shelf)` : ''}. Details arrive in a minute or two.`);
      setTitle('');
      setPicked(null);
      setList('');
      setReview(null);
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
          <div className="autocomplete">
            <input
              autoFocus
              placeholder="Start typing a game"
              value={title}
              onChange={(e) => { setTitle(e.target.value); setPicked(null); setActive(0); setNotice(null); }}
              onKeyDown={onKeyDown}
              autoComplete="off"
              autoCorrect="off"
            />
            {suggestions.length > 0 && (
              <ul className="suggestions glass" role="listbox">
                {suggestions.map((r, i) => (
                  <li key={r.id}>
                    <button type="button" className={`suggestion${i === active ? ' active' : ''}`} onClick={() => pick(r)}>
                      {r.cover ? <img src={coverUrl(r.cover, 'cover_small')} alt="" loading="lazy" /> : <span className="no-cover small" />}
                      <span className="suggestion-info">
                        <b>{r.name}</b>
                        <small>
                          {r.year ?? 'TBA'}
                          {r.systems.slice(0, 4).map((s) => <span key={s} className="suggestion-system"><Logo platform={s} size={11} /> {s}</span>)}
                        </small>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {picked && (
              <div className="picked-game">
                {picked.cover && <img src={coverUrl(picked.cover)} alt="" />}
                <span>
                  <b>{picked.name}</b>
                  <small className="muted">{picked.year ?? 'TBA'} · exact match, cover included</small>
                </span>
              </div>
            )}
            {catalog === null && (
              <p className="muted small">Suggestions appear after the next sync (Settings → Fetch missing details now).</p>
            )}
          </div>
        ) : review ? (
          <div className="review">
            <div className="review-head">
              <b>Review {review.length} games</b>
              <span className="muted small">{review.filter((r) => r.guess).length} best guesses to check</span>
              <button type="button" className="link" onClick={() => setReview(null)}>Back to list</button>
            </div>
            <ListReview rows={review} onChange={setReview} />
          </div>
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
        <button className="primary" disabled={busy || (needsReview ? !lines.length : !entries.length)}>
          {busy ? 'Saving…'
            : mode === 'one' ? 'Put it on the shelf'
              : needsReview ? `Review ${lines.length || ''} games`
                : `Add ${entries.length} ${entries.length === 1 ? 'game' : 'games'} to ${platform}`}
        </button>
      </form>
    </div>
  );
}
