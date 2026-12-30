import { useCallback, useEffect, useRef, useState } from 'react';
import { addGame, sameTitle } from '../../shared/library.js';
import {
  addList, addToQueue, defaultQueue, deleteList, moveInQueue, moveList, newItem, removeFromQueue, renameList,
  resolveItem, setQueueNote,
} from '../../shared/queue.js';
import { forgetConnection, getConnection, isSyncRunning, loadLibrary, mutate, startSync } from './store.js';
import { ALL_TINT, LENGTH_BUCKETS, SORTS, STATUSES, inLengthBucket, platformStyle, systemOrder } from './platforms.js';
import { Shelf } from './components/Shelf.jsx';
import Logo from './components/Logo.jsx';
import Brand from './components/Brand.jsx';
import NowPlaying from './components/NowPlaying.jsx';
import GameModal from './components/GameModal.jsx';
import AddGame from './components/AddGame.jsx';
import Picker from './components/Picker.jsx';
import UpNext from './components/UpNext.jsx';
import Queue from './components/Queue.jsx';
import Connect from './components/Connect.jsx';
import Settings from './components/Settings.jsx';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const VIEWS = [
  { key: 'shelf', label: 'Shelf' },
  { key: 'covers', label: 'Covers' },
  { key: 'queue', label: 'Next to play' },
  { key: 'upnext', label: 'Ideas' },
];

// View choices are remembered on this device only; storage can be unavailable, so never let it break the page.
function readPref(key, allowed, fallback) {
  try {
    const v = localStorage.getItem(key);
    return allowed.includes(v) ? v : fallback;
  } catch {
    return fallback;
  }
}
function readCollapsed() {
  try {
    return new Set(JSON.parse(localStorage.getItem('collapsed') ?? '[]'));
  } catch {
    return new Set();
  }
}

function savePref(key, value) {
  try { localStorage.setItem(key, value); } catch { /* not saved; fine */ }
}

// Fields that come from matching; cleared when you ask to match a game again.
const MATCHED_FIELDS = {
  igdb_id: null, summary: null, genres: null, release_year: null, critic_score: null, user_score: null,
  hltb_id: null, hltb_main: null, hltb_extra: null, hltb_complete: null, times_locked: false, enriched_at: null,
};

export default function App() {
  const [connected, setConnected] = useState(() => Boolean(getConnection().token));
  if (!connected) return <Connect onConnected={() => setConnected(true)} />;
  return <Library onDisconnect={() => { forgetConnection(); setConnected(false); }} />;
}

function Library({ onDisconnect }) {
  const [games, setGames] = useState(null); // null = still loading
  const [queue, setQueue] = useState(defaultQueue); // your "Next to play" order
  const saving = useRef(0); // saves still on their way to GitHub
  const [syncing, setSyncing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [selecting, setSelecting] = useState(false); // mass-select mode
  const [picked, setPicked] = useState(() => new Set()); // ids ticked in that mode
  const [modal, setModal] = useState(null); // 'add' | 'picker' | 'settings' | null
  const [statusFilter, setStatusFilter] = useState('all');
  const [platformFilter, setPlatformFilter] = useState('all');
  const [lengthFilter, setLengthFilter] = useState('all');
  const [sortBy, setSortBy] = useState('title');
  const [view, setView] = useState(() => readPref('view', VIEWS.map((v) => v.key), 'shelf'));
  const [shelfSize, setShelfSize] = useState(() => readPref('shelfSize', ['compact', 'large'], 'compact'));
  const [showFilters, setShowFilters] = useState(false);
  const [collapsed, setCollapsed] = useState(() => readCollapsed()); // systems whose shelf is folded away
  const filtersRef = useRef(null);

  // Close the Filters popover when you click anywhere outside it.
  useEffect(() => {
    if (!showFilters) return;
    const close = (e) => { if (!filtersRef.current?.contains(e.target)) setShowFilters(false); };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [showFilters]);
  const [query, setQuery] = useState('');
  const [highlightId, setHighlightId] = useState(null);
  const [message, setMessage] = useState(null);

  const showLibrary = useCallback((lib) => {
    setGames(lib.games);
    setQueue(lib.queue ?? defaultQueue());
  }, []);

  const load = useCallback(async () => {
    try {
      const [lib, running] = await Promise.all([loadLibrary(), isSyncRunning().catch(() => false)]);
      if (!saving.current) showLibrary(lib); // don't undo a change that's still being saved
      setSyncing(running);
    } catch (err) {
      setMessage(err.message);
      setGames((g) => g ?? []);
    }
  }, [showLibrary]);

  useEffect(() => { load(); }, [load]);

  // While the sync job runs on GitHub (or details are still missing), check back for new covers.
  const pending = games?.filter((g) => !g.enriched_at).length ?? 0;
  useEffect(() => {
    if (!syncing && !pending) return;
    const t = setInterval(load, syncing ? 10000 : 30000);
    return () => clearInterval(t);
  }, [syncing, pending, load]);

  // Save a change to GitHub; the screen already shows it, and reloads if saving fails.
  async function persist(message, change, { sync = false } = {}) {
    saving.current++;
    try {
      const lib = await mutate(message, change).finally(() => { saving.current--; });
      if (!saving.current) showLibrary(lib); // later quick changes are already on screen
      if (sync) await runSync();
    } catch (err) {
      setMessage(err.message);
      load();
    }
  }

  async function runSync(importFrom = 'none') {
    try {
      await startSync(importFrom);
      setSyncing(true);
    } catch (err) {
      setMessage(`Saved, but couldn't start the sync job: ${err.message}`);
    }
  }

  const title = (id) => games.find((g) => g.id === id)?.title ?? 'game';

  function updateGame(id, fields) {
    setGames((gs) => gs.map((g) => (g.id === id ? { ...g, ...fields } : g)));
    persist(`Update ${title(id)}`, (lib) => {
      const game = lib.games.find((g) => g.id === id);
      if (game) Object.assign(game, fields);
    });
  }

  // change(queue) edits the play order in place; it runs on the screen's copy, then on GitHub's.
  function changeQueue(message, change) {
    setQueue((cur) => {
      const next = structuredClone(cur);
      change(next);
      return next;
    });
    persist(message, (lib) => {
      lib.queue ??= defaultQueue();
      change(lib.queue);
    });
  }

  // A candidate you turned out to own: put it on the shelf; the queue then links to it by itself.
  async function ownCandidate(item) {
    try {
      await addGames([{ title: item.title, igdb_id: item.igdb_id, cover_url: item.cover_url }], item.platform, 'digital');
    } catch (err) {
      setMessage(err.message);
    }
  }

  // In select mode a tap ticks/unticks the game; otherwise it opens it.
  function openGame(id) {
    if (!selecting) return setSelectedId(id);
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function stopSelecting() {
    setSelecting(false);
    setPicked(new Set());
  }

  // One save for the whole selection.
  function setStatusForPicked(status) {
    const ids = picked;
    const label = STATUSES.find((s) => s.key === status).label;
    setGames((gs) => gs.map((g) => (ids.has(g.id) ? { ...g, status } : g)));
    persist(`Mark ${ids.size} games as ${label}`, (lib) => {
      for (const g of lib.games) if (ids.has(g.id)) g.status = status;
    });
    setMessage(`${ids.size} ${ids.size === 1 ? 'game' : 'games'} marked ${label}`);
    stopSelecting();
  }

  function setHiddenForPicked(hidden) {
    const ids = picked;
    setGames((gs) => gs.map((g) => (ids.has(g.id) ? { ...g, hidden } : g)));
    persist(`${hidden ? 'Hide' : 'Unhide'} ${ids.size} games`, (lib) => {
      for (const g of lib.games) if (ids.has(g.id)) g.hidden = hidden;
    });
    setMessage(`${ids.size} ${ids.size === 1 ? 'game' : 'games'} ${hidden ? 'hidden' : 'unhidden'}`);
    stopSelecting();
  }

  function removeGame(id) {
    const name = title(id);
    setSelectedId(null);
    setGames((gs) => gs.filter((g) => g.id !== id));
    persist(`Remove ${name}`, (lib) => {
      lib.games = lib.games.filter((g) => g.id !== id);
      for (const s of lib.queue ?? []) s.items = s.items.filter((i) => i.game !== id);
    });
  }

  function refreshGame(id) {
    persist(`Refresh ${title(id)}`, (lib) => {
      const game = lib.games.find((g) => g.id === id);
      if (game) game.enriched_at = null;
    }, { sync: true });
  }

  function rematchGame(id, newTitle) {
    persist(`Match ${newTitle} again`, (lib) => {
      const game = lib.games.find((g) => g.id === id);
      if (!game) return;
      Object.assign(game, MATCHED_FIELDS, { title: newTitle });
      if (!game.cover_locked) game.cover_url = null;
    }, { sync: true });
  }

  // entries: [{ title, igdb_id?, cover_url? }]; an igdb_id (picked from autocomplete) pins the exact match.
  async function addGames(entries, platform, ownership) {
    let added = 0;
    let skipped = 0;
    const lib = await mutate(`Add ${entries.length === 1 ? entries[0].title : `${entries.length} games`}`, (l) => {
      added = 0;
      skipped = 0;
      for (const e of entries) {
        const system = e.platform ?? platform; // a list entry may go under the other Switch
        if (l.games.some((g) => g.platform === system && sameTitle(g.title, e.title))) skipped++;
        else { addGame(l, { ...e, platform: system, ownership }); added++; }
      }
    });
    showLibrary(lib);
    if (added) await runSync();
    return { added, skipped };
  }

  function importFrom(kind) {
    setModal(null);
    setMessage(`Importing your ${kind === 'steam' ? 'Steam' : 'PlayStation'} library on GitHub. New games appear over the next few minutes.`);
    runSync(kind);
  }

  // Roulette: flash random spines, slowing down, and land on the winner.
  async function spin(candidates) {
    setModal(null);
    setStatusFilter('all');
    setPlatformFilter('all');
    setLengthFilter('all');
    setQuery('');
    if (!onShelf) changeView('shelf');
    await sleep(50); // let the shelf render before we look up spines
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
    savePref('view', key);
    if (key === 'queue') stopSelecting();
  }

  function toggleSystem(platform) {
    setCollapsed((cur) => {
      const next = new Set(cur);
      if (next.has(platform)) next.delete(platform);
      else next.add(platform);
      savePref('collapsed', JSON.stringify([...next]));
      return next;
    });
  }
  function changeShelfSize(key) { setShelfSize(key); savePref('shelfSize', key); }

  const onShelf = view === 'shelf' || view === 'covers';

  if (games === null) return <div className="connect"><p className="muted">Loading your library…</p></div>;

  const platforms = [...new Set(games.map((g) => g.platform))].sort(systemOrder);
  const tint = platformFilter === 'all' ? ALL_TINT : [...platformStyle(platformFilter).tint, platformStyle(platformFilter).tint[0]];
  const q = query.trim().toLowerCase();
  const shown = games.filter((g) => !g.hidden);
  const matching = games.filter((g) => (platformFilter === 'all' || g.platform === platformFilter)
    && (!q || g.title.toLowerCase().includes(q)));
  const playing = shown.filter((g) => g.status === 'playing');
  const queued = new Set(queue.flatMap((s) => s.items.map((i) => resolveItem(i, games)?.id)));
  const unqueuedPlaying = playing.filter((g) => !queued.has(g.id));
  const hiddenCount = matching.filter((g) => g.hidden).length;
  // Hidden games only appear when you pick the "Hidden" filter.
  const showingHidden = statusFilter === 'hidden';
  const inScope = matching.filter((g) => Boolean(g.hidden) === showingHidden);
  const visible = inScope
    .filter((g) => (statusFilter === 'all' || showingHidden || g.status === statusFilter) && inLengthBucket(g, lengthFilter))
    .sort(SORTS[sortBy].compare);
  const selected = games.find((g) => g.id === selectedId);
  const activeFilters = (statusFilter !== 'all') + (lengthFilter !== 'all') + (sortBy !== 'title');
  const counts = Object.fromEntries(STATUSES.map((s) => [s.key, matching.filter((g) => !g.hidden && g.status === s.key).length]));

  return (
    <div className={`app${selecting ? ' selecting' : ''}`} style={{ '--t1': tint[0], '--t2': tint[1], '--t3': tint[2] }}>
      <div className="glow" aria-hidden="true"><span /><span /><span /></div>

      {/* The action bar sits outside the frosted header: a blurred parent would stop it
          from pinning to the bottom of the screen on phones. */}
      <div className="top">
        <header className="topbar glass">
          <Brand />
          <input className="search" placeholder="Find a game" value={query} onChange={(e) => setQuery(e.target.value)} />
        </header>
        <nav className="actions glass">
          <button className="primary" onClick={() => setModal('picker')} disabled={!games.some((g) => g.status === 'backlog')}>
            🎲<span> What should I play?</span>
          </button>
          <button onClick={() => setModal('add')}>＋<span> Add</span></button>
          <button onClick={() => setModal('settings')}>⚙︎<span> Settings</span></button>
        </nav>
      </div>

      {message && (
        <div className="toast glass" onClick={() => setMessage(null)}>{message} <span className="muted">(tap to dismiss)</span></div>
      )}
      {(syncing || pending > 0) && (
        <div className="enriching">{syncing ? 'Syncing on GitHub' : 'Waiting for sync'}{pending > 0 && ` · ${pending} games still need covers and details`}</div>
      )}

      {/* "Next to play" shows its own playing games, so there the stand only holds the ones not in it. */}
      {(view !== 'queue' || unqueuedPlaying.length > 0) && (
        <NowPlaying games={view === 'queue' ? unqueuedPlaying : playing} onOpen={openGame} picked={picked} />
      )}

      {/* One bar: systems on the left; view, Select and the Filters popover on the right. */}
      <div className="toolbar glass">
        <nav className="platform-row">
          <button className={`chip${platformFilter === 'all' ? ' active' : ''}`} onClick={() => setPlatformFilter('all')}>
            All <span className="muted">{shown.length}</span>
          </button>
          {platforms.map((p) => (
            <button key={p} className={`chip${platformFilter === p ? ' active' : ''}`} onClick={() => setPlatformFilter(p)}>
              <Logo platform={p} size={14} /> {p}
            </button>
          ))}
        </nav>
        <div className="toolbar-right">
          <div className="segmented">
            {VIEWS.map((v) => (
              <button key={v.key} className={view === v.key ? 'active' : ''} onClick={() => changeView(v.key)}>{v.label}</button>
            ))}
          </div>
          {view !== 'queue' && (
            <button className={`chip${selecting ? ' active' : ''}`} onClick={() => (selecting ? stopSelecting() : setSelecting(true))}>
              {selecting ? 'Cancel' : 'Select'}
            </button>
          )}
          {onShelf && (
            <div className="filters-anchor" ref={filtersRef}>
              <button className={`chip${showFilters ? ' active' : ''}`} onClick={() => setShowFilters((s) => !s)}>
                Filters{activeFilters > 0 && <span className="filter-count">{activeFilters}</span>}
              </button>
              {showFilters && (
                <div className="filters-pop glass">
                  <div className="filters-section">
                    <span className="filter-label">Status</span>
                    <div className="chips">
                      <button className={`chip${statusFilter === 'all' ? ' active' : ''}`} onClick={() => setStatusFilter('all')}>Any</button>
                      {STATUSES.map((s) => (
                        <button key={s.key} className={`chip${statusFilter === s.key ? ' active' : ''}`} onClick={() => setStatusFilter(s.key)}>
                          {s.label} <span className="muted">{counts[s.key]}</span>
                        </button>
                      ))}
                      {(hiddenCount > 0 || showingHidden) && (
                        <button className={`chip${showingHidden ? ' active' : ''}`} onClick={() => setStatusFilter(showingHidden ? 'all' : 'hidden')}>
                          Hidden <span className="muted">{hiddenCount}</span>
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="filters-section">
                    <span className="filter-label">Length</span>
                    <div className="chips">
                      {[{ key: 'all', label: 'Any' }, ...LENGTH_BUCKETS, { key: 'unknown', label: 'Unknown' }].map((b) => (
                        <button key={b.key} className={`chip${lengthFilter === b.key ? ' active' : ''}`} onClick={() => setLengthFilter(b.key)}>
                          {b.label} <span className="muted">{inScope.filter((g) => inLengthBucket(g, b.key)).length}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="filters-section filters-inline">
                    <label className="sort">
                      <span className="filter-label">Sort</span>
                      <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                        {Object.entries(SORTS).map(([key, s]) => <option key={key} value={key}>{s.label}</option>)}
                      </select>
                    </label>
                    {view === 'shelf' && (
                      <span className="chips">
                        <span className="filter-label">Size</span>
                        <button className={`chip${shelfSize === 'compact' ? ' active' : ''}`} onClick={() => changeShelfSize('compact')}>Small</button>
                        <button className={`chip${shelfSize === 'large' ? ' active' : ''}`} onClick={() => changeShelfSize('large')}>Large</button>
                      </span>
                    )}
                  </div>
                  {activeFilters > 0 && (
                    <button className="link" onClick={() => { setStatusFilter('all'); setLengthFilter('all'); setSortBy('title'); }}>
                      Reset filters
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {games.length === 0 ? (
        <div className="empty glass">
          <p>Your shelf is empty.</p>
          <p className="muted">Add a game, or import Steam or PlayStation from Settings.</p>
        </div>
      ) : view === 'queue' ? (
        <Queue
          queue={queue}
          games={games}
          matches={(g) => (platformFilter === 'all' || g.platform === platformFilter) && (!q || g.title.toLowerCase().includes(q))}
          onOpen={openGame}
          onAdd={(section, id) => changeQueue(`Queue ${title(id)}`, (l) => addToQueue(l, section, newItem(games.find((g) => g.id === id))))}
          onRemove={(section, key) => changeQueue('Take a game off the queue', (l) => removeFromQueue(l, section, key))}
          onMove={(move) => changeQueue('Reorder the queue', (l) => moveInQueue(l, move))}
          onNote={(section, key, note) => changeQueue('Edit a queue note', (l) => setQueueNote(l, section, key, note))}
          onOwn={ownCandidate}
          lists={{
            add: (name) => { const id = `list-${Date.now()}`; changeQueue(`Add list ${name}`, (l) => addList(l, id, name)); },
            rename: (id, name) => changeQueue(`Rename a list to ${name}`, (l) => renameList(l, id, name)),
            move: (id, step) => changeQueue('Reorder lists', (l) => moveList(l, id, step)),
            remove: (id) => changeQueue('Delete a list', (l) => deleteList(l, id)),
          }}
        />
      ) : view === 'upnext' ? (
        <UpNext games={inScope} onOpen={openGame} picked={picked} />
      ) : (
        <Shelf
          games={visible}
          view={view === 'covers' ? 'covers' : shelfSize}
          highlightId={highlightId}
          picked={picked}
          onOpen={openGame}
          collapsed={highlightId ? new Set() : collapsed} // open every shelf while the spin runs
          onToggle={toggleSystem}
          showScore={sortBy === 'rating'}
        />
      )}

      {selecting && (
        <div className="bulk-bar glass">
          <div className="bulk-head">
            <b>{picked.size} selected</b>
            {onShelf && (
              <button className="link" onClick={() => setPicked(new Set(visible.map((g) => g.id)))}>
                Select all shown ({visible.length})
              </button>
            )}
            {picked.size > 0 && <button className="link" onClick={() => setPicked(new Set())}>Clear</button>}
          </div>
          <div className="bulk-actions">
            {STATUSES.map((s) => (
              <button key={s.key} className={`status-chip-${s.key}`} disabled={!picked.size} onClick={() => setStatusForPicked(s.key)}>
                {s.label}
              </button>
            ))}
            <button disabled={!picked.size} onClick={() => setHiddenForPicked(!showingHidden)}>
              {showingHidden ? 'Unhide' : 'Hide'}
            </button>
          </div>
        </div>
      )}

      {selected && (
        <GameModal
          key={selected.id}
          game={selected}
          onClose={() => setSelectedId(null)}
          onUpdate={updateGame}
          onRemove={removeGame}
          onRefresh={refreshGame}
          onRematch={rematchGame}
          queue={queue}
          onQueue={(section, on) => changeQueue(`${on ? 'Queue' : 'Unqueue'} ${selected.title}`, (l) => (on
            ? addToQueue(l, section, newItem(selected))
            : removeFromQueue(l, section, `g${selected.id}`)))}
        />
      )}
      {modal === 'add' && <AddGame onAdd={addGames} onClose={() => setModal(null)} />}
      {modal === 'picker' && <Picker games={shown} onSpin={spin} onClose={() => setModal(null)} />}
      {modal === 'settings' && (
        <Settings
          syncing={syncing}
          onImport={importFrom}
          onSync={() => { setModal(null); runSync(); }}
          onDisconnect={onDisconnect}
          onClose={() => setModal(null)}
        />
      )}
    </div>
  );
}
