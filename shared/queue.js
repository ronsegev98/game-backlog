// "Next to play": your own play order, stored in library.json as `queue`, next to `games`:
//   [{ id, name, items: [{ game: 473, note }, ...] }, ...]
// An item points at a game by its library id, so status, cover and times always come from the game
// itself, and one game can sit in several sections. A game you don't own yet is a candidate:
//   { igdb_id, title, platform, cover_url, note }
// `again: true` marks a game you queued after finishing or dropping it: it's ranked, not "Done".

export const defaultQueue = () => [{ id: 'next', name: 'Next to play', items: [] }];

export const keyOf = (item) => (item.game != null ? `g${item.game}` : `c${item.igdb_id}`);

// PC and Steam copies count as the same system when a candidate turns up in your library.
const sameSystem = (a, b) => a === b || (['PC', 'Steam'].includes(a) && ['PC', 'Steam'].includes(b));

// The library game an item stands for; undefined for a candidate you haven't added yet.
export function resolveItem(item, games) {
  if (item.game != null) return games.find((g) => g.id === item.game);
  return games.find((g) => g.igdb_id === item.igdb_id && sameSystem(g.platform, item.platform));
}

export const isDone = (game) => game?.status === 'beaten' || game?.status === 'dropped';

export const newItem = (game) => ({ game: game.id, note: '', ...(isDone(game) && { again: true }) });

const section = (queue, id) => queue.find((s) => s.id === id);

// Each of these changes `queue` in place.
export function addToQueue(queue, sectionId, item) {
  const s = section(queue, sectionId);
  if (s && !s.items.some((i) => keyOf(i) === keyOf(item))) s.items.push(item);
}

export function removeFromQueue(queue, sectionId, key) {
  const s = section(queue, sectionId);
  if (s) s.items = s.items.filter((i) => keyOf(i) !== key);
}

export function setQueueNote(queue, sectionId, key, note) {
  const item = section(queue, sectionId)?.items.find((i) => keyOf(i) === key);
  if (item) item.note = note;
}

// The lists themselves. Deleting one never touches the games in it.
export function addList(queue, id, name) {
  if (!section(queue, id)) queue.push({ id, name, items: [] });
}

export function renameList(queue, id, name) {
  const s = section(queue, id);
  if (s) s.name = name;
}

export function deleteList(queue, id) {
  const at = queue.findIndex((s) => s.id === id);
  if (at >= 0) queue.splice(at, 1);
}

// step: -1 = one place earlier, 1 = one place later
export function moveList(queue, id, step) {
  const at = queue.findIndex((s) => s.id === id);
  if (at < 0 || !queue[at + step]) return;
  [queue[at], queue[at + step]] = [queue[at + step], queue[at]];
}

// Moves an item next to `target` (a key in section `to`), or to the end of `to` without one.
export function moveInQueue(queue, { from, key, to, target = null, after = false }) {
  if (from === to && key === target) return;
  const source = section(queue, from);
  const dest = section(queue, to);
  const item = source?.items.find((i) => keyOf(i) === key);
  if (!item || !dest) return;
  source.items = source.items.filter((i) => i !== item);
  if (dest.items.some((i) => keyOf(i) === key)) return; // already in that section
  const at = dest.items.findIndex((i) => keyOf(i) === target);
  dest.items.splice(at < 0 ? dest.items.length : at + (after ? 1 : 0), 0, item);
}
