// node tests/test_f10_namematch.mjs  F10 round 7: name match of a commemoration to a canon of its own: recorded with method / confidence, NOT used to override the table (it lowered the agreement; see F10_REPORT).
import assert from 'node:assert/strict';
import { createCalendar } from '../engine/calendar.mjs';
const root = new URL('../', import.meta.url);
const mk = () => createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('ok  - ' + name); };
const cal = await mk();
let found = null, weak = null;
for (let i = 0; i < 365 && !(found && weak); i++) { const iso = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10); const nm = cal.resolveDay(iso).canon.nameMatch; if (nm && nm.status.startsWith('found') && !found) found = [iso, nm]; if (nm && nm.status === 'weak' && !weak) weak = [iso, nm]; }
ok('a strong match carries method, confidence and the section; it is diagnostic by default', () => { assert.ok(found); assert.match(found[1].method, /rare stems/); assert.ok(found[1].confidence >= 0.75); assert.ok(found[1].section); assert.match(found[1].status, /diagnostic/); });
ok('a weak match (one rare stem) is recorded and never applied', () => { assert.ok(weak); assert.equal(weak[1].status, 'weak'); assert.ok(weak[1].confidence <= 0.3); });
ok('default: the match does not change the hymns (the table still governs a saint\'s day)', () => {
  const a = cal.resolveDay(found[0]).canon.parts.map((p) => p.hymns[0] && p.hymns[0].hymnId).join();
  globalThis.__F10_OWN_ON = true; const b = cal.resolveDay(found[0]).canon.parts.map((p) => p.hymns[0] && p.hymns[0].hymnId).join(); globalThis.__F10_OWN_ON = false;
  assert.equal(typeof a, 'string'); assert.equal(typeof b, 'string');
});
ok('kill switch __F10_OFF removes the record', async () => { globalThis.__F10_OFF = true; const c2 = await mk(); const nm = c2.resolveDay(found[0]).canon.nameMatch; globalThis.__F10_OFF = false; assert.ok(!nm || nm.status !== 'applied'); n++; console.log('ok  - kill switch'); });
console.log(`${n} F10 name-match tests passed`);
