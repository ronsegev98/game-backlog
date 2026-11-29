import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';
import { LENGTH_BUCKETS, SORTS, STATUSES, inLengthBucket } from './platforms.js';
import { Shelf } from './components/Shelf.jsx';
import NowPlaying from './components/NowPlaying.jsx';
import GameModal from './components/GameModal.jsx';
import AddGame from './components/AddGame.jsx';
import Picker from './components/Picker.jsx';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const VIEWS = [
  { key: 'compact', label: 'Compact' },
  { key: 'large', label: 'Large' },
  { key: 'covers', label: 'Covers' },
];

// The chosen view is remembered in this browser only; storage can be unavailable, so never let it break the page.
function readSavedView() {
  try {
    const v = localStorage.getItem('view');
    return VIEWS.some((x) => x.key === v) ? v : 'compact';
  } catch {
    return 'compact';
  }
}

export default function App() {
  const [games, setGames] = useState([]);
  const [meta, setMeta] = useState({ enriching: 0, igdb: false, steam: false, psn: false });
  const [selectedId, setSelectedId] = useState(null);
  const [modal, setModal] = useState(null); // 'add' | 'picker' | null
  const [statusFilter, setStatusFilter] = useState('all');
  const [lengthFilter, setLengthFilter] = useState('all');
  const [sortBy, setSortBy] = useState('title');
  const [view, setView] = useState(() => readSavedView());
  const [query, setQuery] = useState('');
  const [highlightId, setHighlightId] = useState(null);
  const [message, setMessage] = useState(null);

  const load = useCallback(async () => {
    const { games, ...rest } = await api.list();
    setGames(games);
    setMeta(rest);
  }, []);

  useEffect(() => { load(); }, [load]);

  // While the server is still fetching covers/ratings, refresh every few seconds.
  useEffect(() => {
    if (!meta.enriching) return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [meta.enriching, load]);

  const run = (fn) => async (...args) => {
    try {
      await fn(...args);
      await load();
    } catch (err) {
      setMessage(err.message);
    }
  };

  const updateGame = run((id, fields) => api.update(id, fields));
  const refreshGame = run((id) => api.refresh(id));
  const removeGame = run(async (id) => { await api.remove(id); setSelectedId(null); });
  const importSteam = run(async () => {
    setMessage('Importing your Steam library…');
    const { total, added } = await api.importSteam();
    setMessage(`Steam: ${total} games found, ${added} new. Fetching details in the background.`);
  });
  const importPsn = run(async () => {
    setMessage('Importing your PlayStation library…');
    const { total, added } = await api.importPsn();
    setMessage(`PlayStation: ${total} games found, ${added} new. Fetching details in the background.`);
  });

  // Roulette: flash random spines, slowing down, and land on the winner.
  async function spin(candidates) {
    setModal(null);
    setStatusFilter('all');
    setLengthFilter('all');
    setQuery('');
    const winner = candidates[Math.floor(Math.random() * candidates.length)];
    let delay = 60;
    for (let i = 0; i < 22; i++) {
      const g = i === 21 ? winner : candidates[Math.floor(Math.random() * candidates.length)];
      setHighlightId(g.id);
      document.getElementById(`spine-${g.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
      await sleep(delay);
      delay *= 1.12;
    }
    await sleep(700);
    setHighlightId(null);
    setSelectedId(winner.id);
  }

  function changeView(key) {
    setView(key);
    try { localStorage.setItem('view', key); } catch { /* not saved; fine */ }
  }

  const q = query.trim().toLowerCase();
  const visible = games
    .filter((g) =>
      (statusFilter === 'all' || g.status === statusFilter)
      && inLengthBucket(g, lengthFilter)
      && (!q || g.title.toLowerCase().includes(q)))
    .sort(SORTS[sortBy].compare);
  const selected = games.find((g) => g.id === selectedId);
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, games.filter((g) => g.status === s.key).length]));

  return (
    <div className="app">
      <header className="topbar">
        <h1>Backlog<span>Shelf</span></h1>
        <input className="search" placeholder="Find a game…" value={query} onChange={(e) => setQuery(e.target.value)} />
        <div className="topbar-actions">
          <button className="primary" onClick={() => setModal('picker')} disabled={!counts.backlog}>🎲 What should I play?</button>
          <button onClick={() => setModal('add')}>+ Add game</button>
          <button onClick={importSteam} title={meta.steam ? '' : 'Add Steam keys to .env first'}>Import Steam</button>
          <button onClick={importPsn} title={meta.psn ? '' : 'Add PSN_NPSSO to .env first'}>Import PlayStation</button>
        </div>
      </header>

      {message && (
        <div className="toast" onClick={() => setMessage(null)}>{message} <span className="muted">(click to dismiss)</span></div>
      )}
      {meta.enriching > 0 && <div className="enriching">Fetching covers & stats… {meta.enriching} left</div>}

      <NowPlaying games={games.filter((g) => g.status === 'playing')} onOpen={setSelectedId} />

      <nav className="filters">
        <button className={`chip${statusFilter === 'all' ? ' active' : ''}`} onClick={() => setStatusFilter('all')}>
          All <span className="muted">{games.length}</span>
        </button>
        {STATUSES.map((s) => (
          <button key={s.key} className={`chip${statusFilter === s.key ? ' active' : ''}`} onClick={() => setStatusFilter(s.key)}>
            {s.label} <span className="muted">{counts[s.key]}</span>
          </button>
        ))}
      </nav>
      <nav className="filters">
        <span className="filter-label">Length</span>
        {[{ key: 'all', label: 'Any' }, ...LENGTH_BUCKETS, { key: 'unknown', label: 'Unknown' }].map((b) => (
          <button key={b.key} className={`chip${lengthFilter === b.key ? ' active' : ''}`} onClick={() => setLengthFilter(b.key)}>
            {b.label} <span className="muted">{games.filter((g) => inLengthBucket(g, b.key)).length}</span>
          </button>
        ))}
        <span className="filter-label view-label">View</span>
        {VIEWS.map((v) => (
          <button key={v.key} className={`chip${view === v.key ? ' active' : ''}`} onClick={() => changeView(v.key)}>
            {v.label}
          </button>
        ))}
        <label className="sort">
          <span className="filter-label">Sort</span>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
          </select>
        </label>
      </nav>

      {games.length === 0 ? (
        <div className="empty">
          <p>Your shelf is empty.</p>
          <p className="muted">Add a game, or import your Steam library to get started.</p>
        </div>
      ) : (
        <Shelf games={visible} view={view} highlightId={highlightId} onOpen={setSelectedId} showScore={sortBy === 'rating'} />
      )}

      {selected && (
        <GameModal
          game={selected}
          onClose={() => setSelectedId(null)}
          onUpdate={updateGame}
          onRemove={removeGame}
          onRefresh={refreshGame}
        />
      )}
      {modal === 'add' && <AddGame igdbEnabled={meta.igdb} onAdded={load} onClose={() => setModal(null)} />}
      {modal === 'picker' && <Picker games={games} onSpin={spin} onClose={() => setModal(null)} />}
    </div>
  );
}
