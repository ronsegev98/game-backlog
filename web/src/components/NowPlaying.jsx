export default function NowPlaying({ games, onOpen, picked }) {
  return (
    <section className="now-playing">
      <h2>Now Playing</h2>
      {games.length === 0 ? (
        <p className="muted">Nothing on the stand. Pick a game below, or let the shelf decide 🎲</p>
      ) : (
        <div className="stand">
          {games.map((g) => (
            <button key={g.id} className={`face-out${picked.has(g.id) ? ' picked' : ''}`} onClick={() => onOpen(g.id)} title={g.title}>
              {g.cover_url ? <img src={g.cover_url} alt="" /> : <div className="no-cover">{g.title}</div>}
              <span className="face-out-caption">
                {g.title}
                <small>
                  {g.platform}
                  {g.hltb_main != null && ` · ${g.hltb_main}h main`}
                  {g.playtime_hours ? ` · ${g.playtime_hours}h played` : ''}
                </small>
              </span>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
