// pass 5: additive stanza copies (parent keeps all stanzas), Apr 24 fix (2026+), Friday ԴՁ regime leaf, Sunday Jashoo series, hierarchs' Mankunk, Kirakos Mankunk protected against the Hador cue
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const c = await createCalendar();
const part = (d, p) => c.resolveDay(d).canon.parts.find((x) => x.part === p);
assert.equal(part('2026-05-30', 'hampartsi').hymns[0].page, 270); assert.match(part('2026-05-30', 'hampartsi').hymns[0].incipit, /Հոգին սուրբ էր/);
assert.equal(part('2026-02-15', 'hampartsi').hymns[0].page, 84, 'Poon Paregentan'); assert.notEqual(part('2026-04-24', 'hampartsi').hymns[0].page, 238, 'DF-0424-hamp is shipped disabled (2026 only)');
globalThis.__F10_DF_ENABLE_DISABLED = true; const cE = await createCalendar(); assert.equal(cE.resolveDay('2026-04-24').canon.parts.find((x) => x.part === 'hampartsi').hymns[0].page, 238, 'enabled: Apr 24 (2026 edition)'); delete globalThis.__F10_DF_ENABLE_DISABLED;
assert.equal(part('2026-01-23', 'hampartsi').hymns[0].page, 146, 'Friday ԴՁ regime leaf');
assert.equal(part('2026-01-22', 'mankunk').hymns[0].page, 419, 'Kirakos Mankunk over the Hador cue');
// the parents keep their stanzas: the Pentecost canon Orhnutyun SH8103c282ec still shows all 10, the Poon Orhnutyun SH59e606014a all 18
const seen = {}; for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2028, 0, 1) && Object.keys(seen).length < 2; t += 864e5) { const r = c.resolveDay(new Date(t).toISOString().slice(0, 10)); for (const p of r.canon.parts) for (const h of p.hymns) if (['SH8103c282ec', 'SH59e606014a'].includes(h.hymnId)) seen[h.hymnId] = h.stanzaIds.length; }
if (seen.SH8103c282ec) assert.equal(seen.SH8103c282ec, 10); if (seen.SH59e606014a) assert.equal(seen.SH59e606014a, 18);
// Sunday Jashoo series (R6): a plain autumn Sunday takes the series member of the day mode; kill switch
globalThis.__F10_SUNJASH_ON = true; const cJ = await createCalendar();   // R6 is opt-in (one year only)
const jp = (d) => { const p = cJ.resolveDay(d).canon.parts.find((x) => x.part === 'jashoo'); return p.hymns[0] && p.hymns[0].hymnId; };
const SUNJ = ['SH0ac2665662', 'SH626a529eb7', 'SHdd7768cefd', 'SHc7dd913aa6', 'SH94bc476eee', 'SH4e46837848', 'SHe7ba21e2e0', 'SHbb31987ac1'];
let n = 0; for (let t = Date.UTC(2026, 8, 6); t < Date.UTC(2026, 11, 20); t += 7 * 864e5) if (SUNJ.includes(jp(new Date(t).toISOString().slice(0, 10)))) n++;
assert.ok(n >= 6, 'Sunday series members on plain Sundays: ' + n);
delete globalThis.__F10_SUNJASH_ON;
console.log('pass5 tests ok');
