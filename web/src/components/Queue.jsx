import { useState } from 'react';
import { isDone, keyOf, resolveItem } from '../../../shared/queue.js';
import { platformStyle, remaining } from '../platforms.js';
import { norm } from '../catalog.js';
import Logo from './Logo.jsx';

// Your own play order. Playing games sit on top as "Continue", the rest are ranked, and beaten or
// dropped ones fold into "Done", so finishing a game moves the next one up by itself.
// matches(game) applies the system chips and search box; ranks don't change when filtering.
export default function Queue({ queue, games, matches, onOpen, onAdd, onRemove, onMove, onNote, onOwn, lists }) {
  const [drag, setDrag] = useState(null); // { from, key, to, target, after }
  const [editing, setEditing] = useState(null); // `${section}/${key}` of the row being edited

  function dragOver(e) {
    if (!drag) return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const row = el?.closest('[data-key]');
    const to = el?.closest('[data-section]')?.dataset.section;
    if (!to) return setDrag({ ...drag, to: null });
    const box = row?.getBoundingClientRect();
    setDrag({ ...drag, to, target: row?.dataset.key ?? null, after: box ? e.clientY > box.top + box.height / 2 : false });
  }

  function drop() {
    if (drag?.to && !(drag.to === drag.from && (drag.target === drag.key || !drag.target))) onMove(drag);
    setDrag(null);
  }

  return (
    <div className="queue">
      {queue.map((s, at) => {
        const rows = s.items.map((item) => ({ item, key: keyOf(item), game: resolveItem(item, games) }))
          // Skip games that were deleted or hidden; candidates have no game yet.
          .filter((r) => (r.game ? !r.game.hidden : r.item.game == null));
        const playing = rows.filter((r) => r.game?.status === 'playing');
        const done = rows.filter((r) => isDone(r.game) && !r.item.again);
        const ranked = rows.filter((r) => !playing.includes(r) && !done.includes(r));

        const renderRow = (r, i, kind) => {
          if (!matches(r.game ?? r.item)) return null;
          const id = `${s.id}/${r.key}`;
          const step = (to) => to && onMove({ from: s.id, to: s.id, key: r.key, target: to.key, after: ranked.indexOf(to) > i });
          const dropHere = drag?.to === s.id && drag.target === r.key && drag.key !== r.key;
          return (
            <Row
              key={r.key}
              item={r.item}
              game={r.game}
              kind={kind}
              rank={i + 1}
              className={`${drag?.key === r.key && drag.from === s.id ? ' dragging' : ''}${dropHere ? (drag.after ? ' drop-after' : ' drop-before') : ''}`}
              editing={editing === id}
              onEdit={() => setEditing(editing === id ? null : id)}
              onOpen={onOpen}
              onOwn={onOwn}
              handle={{
                onPointerDown: (e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDrag({ from: s.id, key: r.key, to: null, target: null, after: false });
                },
                onPointerMove: dragOver,
                onPointerUp: drop,
                onPointerCancel: () => setDrag(null),
                onKeyDown: (e) => {
                  if (e.key === 'ArrowUp') { e.preventDefault(); step(ranked[i - 1]); }
                  if (e.key === 'ArrowDown') { e.preventDefault(); step(ranked[i + 1]); }
                },
              }}
            >
              <input
                defaultValue={r.item.note ?? ''}
                placeholder="Note to self"
                aria-label="Note"
                onBlur={(e) => e.target.value.trim() !== (r.item.note ?? '') && onNote(s.id, r.key, e.target.value.trim())}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
              />
              <div className="queue-edit-actions">
                {kind === 'ranked' && i > 0 && <button onClick={() => step(ranked[0])}>Move to top</button>}
                {queue.length > 1 && (
                  <select
                    value=""
                    aria-label="Move to section"
                    onChange={(e) => { onMove({ from: s.id, key: r.key, to: e.target.value }); setEditing(null); }}
                  >
                    <option value="" disabled>Move to…</option>
                    {queue.filter((o) => o.id !== s.id).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                  </select>
                )}
                <button className="danger" onClick={() => onRemove(s.id, r.key)}>Take off list</button>
              </div>
            </Row>
          );
        };

        return (
          <section key={s.id} className={`queue-section glass${drag?.to === s.id && !drag.target ? ' drop-into' : ''}`} data-section={s.id}>
            <div className="queue-head">
              <h2>{s.name} <span className="muted">{ranked.length}</span></h2>
              <button className="queue-icon" onClick={() => setEditing(editing === s.id ? null : s.id)} aria-label={`Customize ${s.name}`} aria-expanded={editing === s.id}>⋯</button>
            </div>
            {editing === s.id && (
              <div className="queue-edit list-edit">
                <input
                  defaultValue={s.name}
                  aria-label="List name"
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (!name) e.target.value = s.name; // a list needs a name
                    else if (name !== s.name) lists.rename(s.id, name);
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                />
                <div className="queue-edit-actions">
                  <button disabled={at === 0} onClick={() => lists.move(s.id, -1)}>Move earlier</button>
                  <button disabled={at === queue.length - 1} onClick={() => lists.move(s.id, 1)}>Move later</button>
                  <button
                    className="danger"
                    onClick={() => (!s.items.length || confirm(`Delete the list "${s.name}"? Its games stay on your shelf, but this order and its notes are lost.`)) && lists.remove(s.id)}
                  >
                    Delete list
                  </button>
                </div>
              </div>
            )}
            <ol>
              {playing.map((r, i) => renderRow(r, i, 'playing'))}
              {ranked.map((r, i) => renderRow(r, i, 'ranked'))}
            </ol>
            {ranked.length === 0 && <p className="muted small">Nothing lined up. Add the next game you want to play.</p>}
            {done.length > 0 && (
              <details>
                <summary>Done ({done.length})</summary>
                <ol>{done.map((r, i) => renderRow(r, i, 'done'))}</ol>
              </details>
            )}
            <AddToSection games={games.filter((g) => !g.hidden && !rows.some((r) => r.game?.id === g.id))} onAdd={(id) => onAdd(s.id, id)} />
          </section>
        );
      })}
      <NewList onAdd={lists.add} />
    </div>
  );
}

function NewList({ onAdd }) {
  const [name, setName] = useState('');
  return (
    <form className="queue-section new-list" onSubmit={(e) => { e.preventDefault(); onAdd(name.trim()); setName(''); }}>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="New list name" aria-label="New list name" />
      <button className="primary" disabled={!name.trim()}>＋ Add list</button>
    </form>
  );
}

function Row({ item, game, kind, rank, className, editing, onEdit, onOpen, onOwn, handle, children }) {
  const g = game ?? item;
  const left = game && remaining(game);
  return (
    <li className={`queue-row ${kind}${kind === 'ranked' && rank === 1 ? ' first' : ''}${className}`} data-key={keyOf(item)} style={{ '--t1': platformStyle(g.platform).tint[0] }}>
      <div className="queue-main">
        <button className="queue-open" onClick={() => game && onOpen(game.id)} disabled={!game}>
          <span className="up-rank">{kind === 'playing' ? '▶' : kind === 'done' ? '✓' : rank}</span>
          {g.cover_url ? <img src={g.cover_url} alt="" loading="lazy" draggable="false" /> : <span className="no-cover small" />}
          <span className="up-info">
            <b>{g.title}</b>
            <small>
              <Logo platform={g.platform} size={12} /> {g.platform}
              {kind === 'playing' && ' · Continue'}
              {kind === 'done' && ` · ${game.status}`}
              {game?.hltb_main != null && kind !== 'done' && (game.playtime_hours >= 1 ? ` · ~${Math.round(left)}h left` : ` · ~${Math.round(game.hltb_main)}h`)}
              {kind === 'ranked' && item.again && ' · again'}
              {!game && ' · not on your shelf yet'}
            </small>
            {item.note && <small className="queue-note">{item.note}</small>}
          </span>
        </button>
        {!game && <button className="chip" onClick={() => onOwn(item)}>I own it</button>}
        <button className="queue-icon" onClick={onEdit} aria-label={`Edit ${g.title}`} aria-expanded={editing}>⋯</button>
        {kind === 'ranked' && <button className="queue-icon queue-handle" {...handle} aria-label={`Reorder ${g.title}: drag, or use the up and down arrow keys`}>⠿</button>}
      </div>
      {editing && <div className="queue-edit">{children}</div>}
    </li>
  );
}

// Search your own library and add a game to this section. Backlog games come first.
function AddToSection({ games, onAdd }) {
  const [query, setQuery] = useState('');
  const words = norm(query).split(' ').filter(Boolean);
  const hits = norm(query).length < 2 ? [] : games
    .filter((g) => words.every((w) => norm(g.title).includes(w)))
    .sort((a, b) => (b.status === 'backlog') - (a.status === 'backlog') || a.title.localeCompare(b.title))
    .slice(0, 6);
  return (
    <div className="queue-add">
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="＋ Add a game from your shelf" />
      {hits.map((g) => (
        <button key={g.id} className="suggestion" onClick={() => { onAdd(g.id); setQuery(''); }}>
          {g.cover_url ? <img src={g.cover_url} alt="" /> : <span className="no-cover small" />}
          <span className="suggestion-info">
            <b>{g.title}</b>
            <small><span><Logo platform={g.platform} size={11} /> {g.platform}</span><span>{g.status}</span></small>
          </span>
        </button>
      ))}
      {norm(query).length >= 2 && hits.length === 0 && <p className="muted small">Not on your shelf. Add it with ＋ first.</p>}
    </div>
  );
}
