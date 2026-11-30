// J2 chants by book rule: invariants over 2026-2030 (run: node tests/test_chants_day.mjs)
import fs from 'fs'; import path from 'path'; import { pathToFileURL, fileURLToPath } from 'url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
globalThis.fetch = async (u) => { const p = decodeURIComponent(String(u).replace('file://', '')); const b = fs.readFileSync(p); return { ok: true, json: async () => JSON.parse(b), text: async () => b.toString() }; };
const { createCalendar } = await import(pathToFileURL(path.join(root, 'engine', 'calendar.mjs')).href);
const cal = await createCalendar({ baseUrl: pathToFileURL(path.join(root, 'engine') + '/').href, dataUrl: pathToFileURL(path.join(root, 'data', 'calendar') + '/').href });
let fails = 0; const bad = (m) => { fails++; if (fails < 40) console.log('FAIL', m); };
const cov = { days: 0, psalm: 0, mesedi: 0, alleluia: 0, none: 0, hinants: 0, lent: 0 };
for (let y = 2026; y <= 2030; y++) for (let d = new Date(Date.UTC(y, 0, 1)); d.getUTCFullYear() === y; d = new Date(d.getTime() + 864e5)) {
  const iso = d.toISOString().slice(0, 10); const r = await cal.resolveDay(iso); const c = r.chantsRules; cov.days++;
  if (!c || !Array.isArray(c.items)) { bad(iso + ' no chantsRules'); continue; }
  const by = (s) => c.items.filter((x) => x.slot === s);
  if (by('psalm').length) cov.psalm++; if (by('mesedi').length) cov.mesedi++; if (by('alleluia').length) cov.alleluia++; if (!c.items.length) cov.none++;
  const eo = r.easterOffset;
  if (eo >= 0 && eo <= 49) {
    cov.hinants++; const n = eo + 1, p = by('psalm')[0];
    if (!p) { bad(iso + ' Hinants day ' + n + ' has no psalm'); continue; }
    const want = [3 * n - 2, 3 * n - 1, 3 * n].join(',');
    if (p.psalms.join(',') !== want) bad(iso + ' Hinants day ' + n + ' psalms ' + p.psalms + ' want ' + want);
    if (p.verses.length !== 3 || p.verses.some((v) => !v.armenian)) bad(iso + ' Hinants verses missing');
    if (!p.after) bad(iso + ' Hinants verse alleluias flag off');
    if (!by('alleluia').length) bad(iso + ' Hinants no alleluia');
  }
  for (const sl of ['psalm', 'mesedi', 'alleluia']) if (by(sl).length > 1 && !(eo >= -8 && eo <= -1 && new Set(by(sl).map((x) => x.rule)).size === by(sl).length)) bad(iso + ' duplicate ' + sl + ' items');   // round 4: Holy Week has several Psalms / Alleluias, each with its own rule, before different readings
  for (const it of c.items) {
    if (it.slot === 'alleluia' && (!it.prefix || it.prefix.english !== 'Alleluia, alleluia.')) bad(iso + ' alleluia without prefix');
    if (it.slot !== 'alleluia' && it.prefix) bad(iso + ' prefix on ' + it.slot);
    if (!it.verses.length || it.verses.some((v) => !v.armenian)) bad(iso + ' ' + it.slot + ' ' + it.rule + ' verse without Armenian text');
  }
  const mk = (r.commemorations || []).filter((x) => x.role === 'main').map((x) => x.kind), plain = mk.length && mk.every((k) => ['fast_weekday', 'ferial', 'numbered_day'].includes(k));
  const hasG = (r.readings || []).some((x) => /^(Matthew|Mark|Luke|John)\b/.test(String(x.book || '')));
  if (r.fasting.status === 'fast' && plain && ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].includes(r.weekday) && (eo < -8 || eo > 55)) {
    if ((r.readings || []).length && !by('mesedi').length) bad(iso + ' plain fast weekday with readings but no Meseti');
    if (hasG && !by('alleluia').length) bad(iso + ' plain fast weekday with a Gospel but no alleluia');
    if (hasG && ['Mon', 'Tue', 'Thu'].includes(r.weekday) && ['ԱՁ', 'ԴԿ'].includes(r.mode.armenian) && by('alleluia')[0].rule !== 'ALL-AL-03') bad(iso + ' shabatapahots rule not applied');
  }
  if (!hasG && by('alleluia').length) bad(iso + ' alleluia on a day with no Gospel');
}
console.log(JSON.stringify(cov), fails ? fails + ' FAILURES' : 'all ok');
process.exit(fails ? 1 : 0);
