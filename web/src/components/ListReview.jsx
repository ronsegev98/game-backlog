import { coverUrl, norm, searchCatalog, systemFor, titleFor } from '../catalog.js';

// Turns pasted lines into review rows: each line's best catalog match plus a few alternatives.
export function matchLines(catalog, lines, platform) {
  return lines.map((line) => {
    const options = catalog ? searchCatalog(catalog, line, platform, 6) : [];
    const exact = options.length > 0 && norm(options[0].name) === norm(line.replace(/\(\d{4}\)\s*$/, ''));
    return { line, options, choice: options.length ? 0 : -1, include: true, guess: options.length > 0 && !exact };
  });
}

// What each included row saves: the chosen match (exact IGDB id + cover), or the line as typed.
export function rowsToEntries(rows, platform) {
  return rows.filter((r) => r.include).map((r) => {
    const match = r.options[r.choice];
    return match
      ? { title: titleFor(match), igdb_id: match.id, cover_url: coverUrl(match.cover), platform: systemFor(match, platform) }
      : { title: r.line };
  });
}

export default function ListReview({ rows, onChange }) {
  const update = (i, fields) => onChange(rows.map((r, j) => (j === i ? { ...r, ...fields } : r)));
  return (
    <ul className="review-list">
      {rows.map((r, i) => {
        const match = r.options[r.choice];
        return (
          <li key={i} className={`review-row${r.include ? '' : ' excluded'}${r.guess ? ' guess' : ''}`}>
            <input type="checkbox" checked={r.include} onChange={(e) => update(i, { include: e.target.checked })} aria-label={`Include ${r.line}`} />
            {match?.cover ? <img src={coverUrl(match.cover, 'cover_small')} alt="" /> : <span className="no-cover small" />}
            <span className="review-info">
              <b>{match ? match.name : r.line}</b>
              <small>
                {match ? `${match.year ?? 'TBA'} · ${match.systems.slice(0, 3).join(', ')}` : 'No match found: added as typed'}
                {r.guess && <span className="review-flag"> · best guess for “{r.line}”</span>}
              </small>
            </span>
            {r.options.length > 0 && (
              <select value={r.choice} onChange={(e) => update(i, { choice: Number(e.target.value), guess: false })} aria-label={`Change match for ${r.line}`}>
                {r.options.map((o, k) => <option key={o.id} value={k}>{o.name} ({o.year ?? 'TBA'})</option>)}
                <option value={-1}>Use “{r.line}” as typed</option>
              </select>
            )}
          </li>
        );
      })}
    </ul>
  );
}
