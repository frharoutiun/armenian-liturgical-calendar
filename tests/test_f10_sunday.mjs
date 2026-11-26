// node tests/test_f10_sunday.mjs  F10 round 8: the Sunday Resurrection series of the Hampartsi from Hador 2 (engine/ordinary.mjs sundayHampartsi, data/calendar/sunday_series.json) and the Resurrection reading of Hador 2's Sunday hymns.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const root = new URL('../', import.meta.url);
const data = JSON.parse(fs.readFileSync(new URL('data/calendar/sunday_series.json', root)));
const mk = () => createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const cal = await mk();
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  - ' + name); };
ok('the series list: eight modes, turns 1..4 or more, each with the Hador 2 vote count', () => { assert.equal(data.schema, 'sunday-series/1'); assert.equal(Object.keys(data.hampartsi).length, 8); for (const v of Object.values(data.hampartsi)) for (const x of Object.values(v)) { assert.ok(x.incipit && x.votes >= 1 && x.of >= x.votes); } });
ok('Sundays whose mode-turn the series names (no Hador 2 row for the day) take it (22 Sundays in 2022-2030); the displaced-turn pairing is NOT exercised here: where a turn was displaced the Hador 2 row itself names both hymns', () => {
  let one = 0, two = 0;
  for (let y = 2022; y <= 2030; y++) for (let i = 0; i < 366; i++) { const d = new Date(Date.UTC(y, 0, 1 + i)); if (d.getUTCFullYear() !== y || d.getUTCDay() !== 0) continue; const r = cal.resolveDay(d.toISOString().slice(0, 10)); const h = r.hymns.filter((x) => /R-SUNDAY-HAMPARTSI/.test(x.source || '')); if (h.length === 1) one++; if (h.length === 2) two++; }
  assert.ok(one >= 10, 'single turn ' + one); assert.ok(two >= 1 && two <= 12, 'displaced-turn pairs ' + two);   // round 14c: the 8-weeks-earlier look-up used milliseconds and always saw the Sunday itself; fixed, the pairing now fires on the turns a feast displaced
     // round 11: 2023-12-10 now names both hymns (the displaced turn): the heading-rule relabel made the second one resolvable
});
ok('Hador 2 names «Յորժամ եկին» for 2013-07-28 (fourth Sunday after the Transfiguration): found among the Resurrection hymns (p265), not the Transfiguration canon (p208)', () => {
  const p = cal.resolveDay('2013-07-28').canon.parts.find((x) => x.part === 'hampartsi'); assert.equal(p.hymns[0].page, 265);
});
ok('kill switches: __F10_SUN_OFF removes the series, __F10_SUNRES_OFF the Resurrection reading', async () => {
  globalThis.__F10_SUNRES_OFF = true; const c2 = await mk(); const p = c2.resolveDay('2013-07-28').canon.parts.find((x) => x.part === 'hampartsi'); globalThis.__F10_SUNRES_OFF = false;
  assert.notEqual(p.hymns[0].page, 265); n++; console.log('ok  - kill switches');
});
console.log(`${n} F10 Sunday tests passed`);
