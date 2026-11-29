import { useState } from 'react';
import { bestScore } from '../platforms.js';

const HOUR_OPTIONS = [null, 5, 10, 20, 40];
const SCORE_OPTIONS = [null, 70, 80, 90];

export default function Picker({ games, onSpin, onClose }) {
  const platforms = [...new Set(games.map((g) => g.platform))];
  const [chosenPlatforms, setChosenPlatforms] = useState(platforms);
  const [maxHours, setMaxHours] = useState(null);
  const [minScore, setMinScore] = useState(null);

  const candidates = games.filter((g) =>
    g.status === 'backlog'
    && chosenPlatforms.includes(g.platform)
    && (maxHours == null || (g.hltb_main != null && g.hltb_main <= maxHours))
    && (minScore == null || (bestScore(g) ?? 0) >= minScore));

  const togglePlatform = (p) =>
    setChosenPlatforms((cur) => (cur.includes(p) ? cur.filter((x) => x !== p) : [...cur, p]));

  return (
    <div className="backdrop" onClick={onClose}>
      <div className="modal glass picker-modal" onClick={(e) => e.stopPropagation()}>
        <button className="close" onClick={onClose} aria-label="Close">×</button>
        <h2>🎲 What should I play?</h2>
        <p className="muted">Picks from your <b>backlog</b>.</p>

        <h3>On</h3>
        <div className="chips">
          {platforms.map((p) => (
            <button key={p} className={`chip${chosenPlatforms.includes(p) ? ' active' : ''}`} onClick={() => togglePlatform(p)}>
              {p}
            </button>
          ))}
        </div>

        <h3>I have time for…</h3>
        <div className="chips">
          {HOUR_OPTIONS.map((h) => (
            <button key={h ?? 'any'} className={`chip${maxHours === h ? ' active' : ''}`} onClick={() => setMaxHours(h)}>
              {h == null ? 'Anything' : `≤ ${h}h`}
            </button>
          ))}
        </div>

        <h3>Only well-reviewed</h3>
        <div className="chips">
          {SCORE_OPTIONS.map((s) => (
            <button key={s ?? 'any'} className={`chip${minScore === s ? ' active' : ''}`} onClick={() => setMinScore(s)}>
              {s == null ? "Don't care" : `${s}+`}
            </button>
          ))}
        </div>

        <button className="primary spin" disabled={!candidates.length} onClick={() => onSpin(candidates)}>
          Spin the shelf ({candidates.length} {candidates.length === 1 ? 'game' : 'games'})
        </button>
      </div>
    </div>
  );
}
