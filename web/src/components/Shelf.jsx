import { bestScore, platformStyle } from '../platforms.js';

export function Spine({ game, highlighted, onOpen, showScore }) {
  const { color, height } = platformStyle(game.platform);
  const physical = game.ownership === 'physical';
  const score = bestScore(game);
  const footText = showScore
    ? (score != null ? `★${score}` : null)
    : (game.hltb_main != null ? `${Math.round(game.hltb_main)}h` : null);
  return (
    <button
      id={`spine-${game.id}`}
      className={`spine status-${game.status}${highlighted ? ' highlighted' : ''}`}
      style={{ '--band': color, height: `calc(${height}px * var(--spine-scale))` }}
      onClick={() => onOpen(game.id)}
      title={game.title}
    >
      <span className="spine-band">{game.platform}</span>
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
export function CoverTile({ game, highlighted, onOpen }) {
  const score = bestScore(game);
  const meta = [
    game.hltb_main != null && `${Math.round(game.hltb_main)}h`,
    score != null && `★${score}`,
    game.ownership === 'physical' && 'physical',
  ].filter(Boolean).join(' · ');
  return (
    <button
      id={`spine-${game.id}`}
      className={`cover-tile status-${game.status}${highlighted ? ' highlighted' : ''}`}
      onClick={() => onOpen(game.id)}
      title={game.title}
    >
      {game.cover_url ? <img src={game.cover_url} alt="" loading="lazy" /> : <div className="no-cover">{game.title}</div>}
      <span className="cover-title">{game.title}</span>
      <span className="cover-meta">{meta}</span>
    </button>
  );
}

// Everything sits on one shelf unit (like a real shelf); a divider card starts each platform.
// Games keep their sort order inside each platform; platforms stay alphabetical.
export function Shelf({ games, view, highlightId, onOpen, showScore }) {
  const Item = view === 'covers' ? CoverTile : Spine;
  const groups = Object.entries(Object.groupBy(games, (g) => g.platform))
    .sort(([a], [b]) => a.localeCompare(b));
  return (
    <div className={`shelf-unit view-${view}`}>
      {groups.flatMap(([platform, list]) => [
        <div key={`divider-${platform}`} className="divider" style={{ '--band': platformStyle(platform).color }}>
          <span>{platform}</span>
          <small>{list.length}</small>
        </div>,
        ...list.map((g) => (
          <Item key={g.id} game={g} highlighted={g.id === highlightId} onOpen={onOpen} showScore={showScore} />
        )),
      ])}
    </div>
  );
}
