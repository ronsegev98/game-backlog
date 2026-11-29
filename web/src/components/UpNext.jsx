import { useState } from 'react';
import { UP_NEXT, bestScore, platformStyle, remaining } from '../platforms.js';
import Logo from './Logo.jsx';

// Suggestions from your backlog: short-and-good, best reviewed, or the ones you've already started.
export default function UpNext({ games, onOpen, picked }) {
  const [list, setList] = useState('quick');
  const picks = UP_NEXT[list].pick(games.filter((g) => g.status === 'backlog')).slice(0, 30);

  return (
    <section className="up-next">
      <div className="chips">
        {Object.entries(UP_NEXT).map(([key, l]) => (
          <button key={key} className={`chip${list === key ? ' active' : ''}`} onClick={() => setList(key)}>{l.label}</button>
        ))}
      </div>
      <p className="muted small">{UP_NEXT[list].hint}</p>
      {picks.length === 0 && <p className="muted">Nothing here yet. Games show up once their scores and times are fetched.</p>}
      <ol className="up-list">
        {picks.map((g, i) => {
          const score = bestScore(g);
          return (
            <li key={g.id}>
              <button className={`up-row glass${picked.has(g.id) ? ' picked' : ''}`} onClick={() => onOpen(g.id)} style={{ '--t1': platformStyle(g.platform).tint[0] }}>
                <span className="up-rank">{i + 1}</span>
                {g.cover_url ? <img src={g.cover_url} alt="" loading="lazy" /> : <span className="no-cover small" />}
                <span className="up-info">
                  <b>{g.title}</b>
                  <small>
                    <Logo platform={g.platform} size={12} /> {g.platform}
                    {g.hltb_main != null && ` · ${g.hltb_main}h`}
                    {score != null && ` · ★${score}`}
                    {list === 'started' && remaining(g) !== Infinity && ` · ${Math.round(remaining(g))}h left`}
                  </small>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
