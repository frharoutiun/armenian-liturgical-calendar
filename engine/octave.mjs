// F10 round 6: the n-th day of an octave takes the book's section of that ordinal (see data/calendar/octave_families.json).
import { armKey } from './hymns.mjs';
let CFG = null, IDX = null;
export function setOctaveConfig(c) { CFG = c; IDX = null; }
const key = (s) => armKey(String(s || ''));
// index: family feast stem -> { ordinal -> canon id }, built from the canon titles (first-day section carries the feast's name; the following «<ordinal> ԱՒՈՒՐՆ» sections belong to it)
function build(canons) {
  const ordKeys = Object.entries(CFG.ordinal_words).map(([w, n]) => [key(w), n]);
  const rows = Object.entries(canons).map(([cid, k]) => ({ cid, page: (k.pages || [999999])[0], t: key(k.title) })).sort((a, b) => a.page - b.page);
  const idx = {}; let cur = null;
  for (const r of rows) {
    const m = r.t.match(/^կանոն(.*)աւրն$|^կանոն(.*)աւրն/);   // «կանոն … աւրն» (the title with the letters of ԱՒՈՒՐՆ, ու -> ւ)
    const body = r.t.replace(/^կանոն/, '');
    const day = body.endsWith(key('աւուրն')) ? body.slice(0, body.length - key('աւուրն').length) : null;
    if (day == null) { cur = null; continue; }
    const hit = ordKeys.find(([w]) => day.endsWith(w));
    if (!hit) { cur = null; continue; }
    const [w, n] = hit; const feast = day.slice(0, day.length - w.length);
    if (n === 1 && feast) { cur = feast; (idx[cur] = idx[cur] || {})[1] = r.cid; }
    else if (!feast && cur && n > 1) (idx[cur] = idx[cur] || {})[n] = r.cid;
    else cur = null;
  }
  return idx;
}
// commemoration: { kind, armenian }  ->  canon id or null
export function octaveCanon(comm, canons) {
  if (globalThis.__F10_OFF || globalThis.__F10_OCT_OFF || !CFG || !comm || comm.kind !== 'numbered_day') return null;
  const m = String(comm.armenian || '').trim().match(/^(\S+?)\.?\s+(?:օրն?|աւուր)\s+(.+)$/); if (!m) return null;
  const n = CFG.ordinal_letters[m[1]] || (Object.entries(CFG.ordinal_words).find(([w]) => key(w) === key(m[1])) || [])[1];
  if (!n || n < 2) return null;
  const stem = key(m[2].replace(/[\[\]()]/g, ' '));
  const alias = Object.entries(CFG.family_alias).find(([a]) => stem.includes(key(a)));
  if (!alias) return null;
  if (!IDX) IDX = build(canons);
  const fam = Object.entries(IDX).find(([f]) => f.includes(key(alias[1])) || key(alias[1]).includes(f));
  return fam && fam[1][n] || null;
}
