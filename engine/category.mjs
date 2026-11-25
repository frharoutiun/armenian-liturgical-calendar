// F10 round 5: a DERIVED category per commemoration (martyr, hierarch, priest, doctor, ascetic, apostle, prophet, virgin, soldier, king, theotokos, cross).
// Evidence, in order: the kind of hymn the Tonatsoyts names for the day (high confidence), the words of the commemoration's own name (medium). Never edits source text.
// data/calendar/category_words.json holds the word lists and the priority. Returns { primary, all, basis, confidence } (primary '' when no evidence).
import { armKey } from './hymns.mjs';
let WORDS = null;
export function setCategoryWords(w) { WORDS = w; WORDS._k = null; }
const prep = () => { if (!WORDS) return null; if (!WORDS._k) { const f = (o) => Object.fromEntries(Object.entries(o || {}).map(([c, ws]) => [c, ws.map(armKey).filter((x) => x.length >= 3)])); WORDS._k = { name: f(WORDS.name_words), cue: f(WORDS.hymn_cue_words) }; } return WORDS._k; };
export function categoryOf(names, hymnsRaw) {
  const k = prep(); if (!k) return { primary: '', all: [], basis: 'no word list', confidence: 0 };
  const found = new Map();
  const cueText = (hymnsRaw || []).map((h) => armKey((h.incipit || '') + ' ' + (h.type || ''))).join(' ');
  for (const [c, ws] of Object.entries(k.cue)) if (ws.some((w) => cueText.includes(w))) found.set(c, 'hymn');
  const nameText = (names || []).map(armKey).join(' ');
  for (const [c, ws] of Object.entries(k.name)) if (!found.has(c) && ws.some((w) => nameText.includes(w))) found.set(c, 'name');
  const pri = WORDS.priority; const all = [...found.keys()].sort((a, b) => pri.indexOf(a) - pri.indexOf(b));
  const primary = all[0] || '';
  return { primary, all, basis: primary ? (found.get(primary) === 'hymn' ? "the kind of hymn the Tonatsoyts names for the day" : "words of the commemoration's name") : 'no evidence', confidence: primary ? (found.get(primary) === 'hymn' ? 0.9 : 0.6) : 0 };
}
