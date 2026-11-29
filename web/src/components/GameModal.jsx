import { PLATFORMS, STATUSES } from '../platforms.js';

const Stat = ({ label, value, suffix = '' }) => (
  <div className="stat">
    <span className="stat-value">{value != null ? `${value}${suffix}` : '—'}</span>
    <span className="stat-label">{label}</span>
  </div>
);

export default function GameModal({ game, onClose, onUpdate, onRemove, onRefresh }) {
  const q = encodeURIComponent(game.title);
  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal game-modal" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <div className="case-out">
          {game.cover_url ? <img src={game.cover_url} alt="" /> : <div className="no-cover big">{game.title}</div>}
        </div>
        <div className="details">
          <h2>{game.title}</h2>
          <p className="muted">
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

          <div className="actions">
            <button className="ghost" onClick={() => onRefresh(game.id)}>↻ Refresh data</button>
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
