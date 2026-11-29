import { platformStyle } from '../platforms.js';

export function Spine({ game, highlighted, onOpen }) {
  const { color, height } = platformStyle(game.platform);
  const physical = game.ownership === 'physical';
  return (
    <button
      id={`spine-${game.id}`}
      className={`spine status-${game.status}${highlighted ? ' highlighted' : ''}`}
      style={{ '--band': color, height }}
      onClick={() => onOpen(game.id)}
      title={game.title}
    >
      <span className="spine-band">{game.platform}</span>
      <span
        className="spine-art"
        style={game.cover_url ? { backgroundImage: `url(${game.cover_url})` } : undefined}
      />
      <span className="spine-title">{game.title}</span>
      {(physical || game.hltb_main != null) && (
        <span className="spine-foot">
          {physical && <span className="spine-disc" title="Physical copy" />}
          {game.hltb_main != null && `${Math.round(game.hltb_main)}h`}
        </span>
      )}
    </button>
  );
}

// Everything sits on one shelf unit (like a real shelf); a divider card starts each platform.
export function Shelf({ games, highlightId, onOpen }) {
  const groups = Object.groupBy(games, (g) => g.platform);
  return (
    <div className="shelf-unit">
      {Object.entries(groups).flatMap(([platform, list]) => [
        <div key={`divider-${platform}`} className="divider" style={{ '--band': platformStyle(platform).color }}>
          <span>{platform}</span>
          <small>{list.length}</small>
        </div>,
        ...list.map((g) => (
          <Spine key={g.id} game={g} highlighted={g.id === highlightId} onOpen={onOpen} />
        )),
      ])}
    </div>
  );
}
