import { useState } from 'react';
import { PLATFORMS, STATUSES, platformStyle } from '../platforms.js';
import Logo from './Logo.jsx';

const Stat = ({ label, value, suffix = '' }) => (
  <div className="stat">
    <span className="stat-value">{value != null ? `${value}${suffix}` : '—'}</span>
    <span className="stat-label">{label}</span>
  </div>
);

export default function GameModal({ game, onClose, onUpdate, onRemove, onRefresh, onRematch, queue, onQueue }) {
  const q = encodeURIComponent(game.title);
  const [matchAs, setMatchAs] = useState(game.title);
  const [coverLink, setCoverLink] = useState('');
  const { tint } = platformStyle(game.platform);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal glass game-modal" onClick={(e) => e.stopPropagation()} style={{ '--t1': tint[0], '--t2': tint[1] }}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <div className="case-out">
          {game.cover_url ? <img src={game.cover_url} alt="" /> : <div className="no-cover big">{game.title}</div>}
        </div>
        <div className="details">
          <h2>{game.title}</h2>
          <p className="muted">
            <Logo platform={game.platform} size={13} /> {game.platform}
            {' · '}
            {[game.release_year, game.genres].filter(Boolean).join(' · ')}
            {!game.enriched_at && ' · fetching details…'}
          </p>

          <div className="status-row">
            {STATUSES.map((s) => (
              <button
                key={s.key}
                className={`chip status-chip-${s.key}${game.status === s.key ? ' active' : ''}`}
                onClick={() => onUpdate(game.id, { status: s.key })}
              >
                {s.label}
              </button>
            ))}
          </div>

          <h3>Next to play</h3>
          <div className="chips">
            {queue.map((s) => {
              const on = s.items.some((i) => i.game === game.id);
              return (
                <button key={s.id} className={`chip${on ? ' active' : ''}`} aria-pressed={on} onClick={() => onQueue(s.id, !on)}>
                  {on ? '✓' : '＋'} {s.name}
                </button>
              );
            })}
          </div>

          <h3>How long to beat</h3>
          <div className="stats">
            <Stat label="Main story" value={game.hltb_main} suffix="h" />
            <Stat label="Main + extras" value={game.hltb_extra} suffix="h" />
            <Stat label="Completionist" value={game.hltb_complete} suffix="h" />
            {game.playtime_hours != null && <Stat label="You played" value={game.playtime_hours} suffix="h" />}
          </div>

          <h3>Reception</h3>
          <div className="stats">
            <Stat label="Critics" value={game.critic_score} />
            <Stat label="Users (IGDB)" value={game.user_score} />
            {game.steam_appid && (
              <Stat label={game.steam_review_desc ?? 'Steam'} value={game.steam_review_pct} suffix="%" />
            )}
          </div>

          {game.summary && <p className="summary">{game.summary}</p>}

          <div className="edit-row">
            <label>
              Platform
              <input
                list="platform-options"
                defaultValue={game.platform}
                onBlur={(e) => e.target.value.trim() && e.target.value !== game.platform
                  && onUpdate(game.id, { platform: e.target.value.trim() })}
              />
            </label>
            <label>
              Copy
              <select value={game.ownership} onChange={(e) => onUpdate(game.id, { ownership: e.target.value })}>
                <option value="digital">Digital</option>
                <option value="physical">Physical</option>
              </select>
            </label>
          </div>
          <datalist id="platform-options">
            {Object.keys(PLATFORMS).map((p) => <option key={p} value={p} />)}
          </datalist>

          <div className="links">
            <a href={game.hltb_id ? `https://howlongtobeat.com/game/${game.hltb_id}` : `https://howlongtobeat.com/?q=${q}`} target="_blank" rel="noreferrer">HowLongToBeat ↗</a>
            <a href={`https://www.metacritic.com/search/${q}/`} target="_blank" rel="noreferrer">Metacritic ↗</a>
            {game.steam_appid && <a href={`https://store.steampowered.com/app/${game.steam_appid}`} target="_blank" rel="noreferrer">Steam ↗</a>}
          </div>

          <details className="fix-match">
            <summary>Wrong game or cover?</summary>
            <p className="muted small">Search again under another name (this also renames it on your shelf):</p>
            <div className="inline-form">
              <input value={matchAs} onChange={(e) => setMatchAs(e.target.value)} />
              <button disabled={!matchAs.trim()} onClick={() => onRematch(game.id, matchAs.trim())}>Match again</button>
            </div>
            <p className="muted small">Or use your own cover (paste an image link, e.g. from a store page):</p>
            <div className="inline-form">
              <input value={coverLink} onChange={(e) => setCoverLink(e.target.value)} placeholder="https://…/cover.jpg" />
              <button
                disabled={!/^https:\/\//.test(coverLink.trim())}
                onClick={() => { onUpdate(game.id, { cover_url: coverLink.trim(), cover_locked: true }); setCoverLink(''); }}
              >
                Use cover
              </button>
            </div>
          </details>

          <div className="modal-actions">
            <button className="ghost" onClick={() => onRefresh(game.id)}>↻ Refresh data</button>
            <button className="ghost" onClick={() => { onUpdate(game.id, { hidden: !game.hidden }); onClose(); }}>
              {game.hidden ? 'Unhide' : 'Hide'}
            </button>
            <button
              className="ghost danger"
              onClick={() => confirm(`Remove "${game.title}" from your library?`) && onRemove(game.id)}
            >
              Remove
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
