import { bestScore, platformStyle, systemOrder } from '../platforms.js';
import Logo from './Logo.jsx';

export function Spine({ game, highlighted, picked, onOpen, showScore }) {
  const { band, height } = platformStyle(game.platform);
  const physical = game.ownership === 'physical';
  const score = bestScore(game);
  const footText = showScore
    ? (score != null ? `★${score}` : null)
    : (game.hltb_main != null ? `${Math.round(game.hltb_main)}h` : null);
  return (
    <button
      id={`spine-${game.id}`}
      className={`spine status-${game.status}${highlighted ? ' highlighted' : ''}${picked ? ' picked' : ''}`}
      style={{ '--band': band, height: `calc(${height}px * var(--spine-scale))` }}
      onClick={() => onOpen(game.id)}
      title={game.title}
    >
      <span className="spine-band"><Logo platform={game.platform} size={14} /></span>
      <span
        className="spine-art"
        style={game.cover_url ? { backgroundImage: `url(${game.cover_url})` } : undefined}
      />
      <span className="spine-title">{game.title}</span>
      {(physical || footText) && (
        <span className="spine-foot">
          {physical && <span className="spine-disc" title="Physical copy" />}
          {footText}
        </span>
      )}
    </button>
  );
}

// Face-out box for the "Covers" view.
export function CoverTile({ game, highlighted, picked, onOpen }) {
  const score = bestScore(game);
  const meta = [
    game.hltb_main != null && `${Math.round(game.hltb_main)}h`,
    score != null && `★${score}`,
    game.ownership === 'physical' && 'physical',
  ].filter(Boolean).join(' · ');
  return (
    <button
      id={`spine-${game.id}`}
      className={`cover-tile status-${game.status}${highlighted ? ' highlighted' : ''}${picked ? ' picked' : ''}`}
      onClick={() => onOpen(game.id)}
      title={game.title}
    >
      {game.cover_url ? <img src={game.cover_url} alt="" loading="lazy" /> : <div className="no-cover">{game.title}</div>}
      <span className="cover-title">{game.title}</span>
      <span className="cover-meta">{meta}</span>
    </button>
  );
}

// One shelf per system, each glowing in that system's colours. Games keep their sort order.
// Tapping a system's header collapses or expands its shelf.
export function Shelf({ games, view, highlightId, picked, onOpen, showScore, collapsed, onToggle }) {
  const Item = view === 'covers' ? CoverTile : Spine;
  const groups = Object.entries(Object.groupBy(games, (g) => g.platform))
    .sort(([a], [b]) => systemOrder(a, b));
  return groups.map(([platform, list]) => {
    const { tint } = platformStyle(platform);
    const isCollapsed = collapsed.has(platform);
    return (
      <section key={platform} className={`shelf${isCollapsed ? ' collapsed' : ''}`} style={{ '--t1': tint[0], '--t2': tint[1] }}>
        <h2 className="shelf-label">
          <button className="shelf-toggle" onClick={() => onToggle(platform)} aria-expanded={!isCollapsed}>
            <span className="shelf-logo"><Logo platform={platform} size={15} /></span>
            {platform} <span className="muted">{list.length}</span>
            <span className="chevron" aria-hidden="true">▾</span>
          </button>
        </h2>
        {!isCollapsed && (
          <div className={`shelf-unit view-${view}`}>
            {list.map((g) => (
              <Item key={g.id} game={g} highlighted={g.id === highlightId} picked={picked.has(g.id)} onOpen={onOpen} showScore={showScore} />
            ))}
          </div>
        )}
      </section>
    );
  });
}
