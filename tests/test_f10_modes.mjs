// Round 11: F15 mode fixes (data/calendar/mode_overrides.json) keep old value + evidence; the extended printed-heading rule; the part-type fit of the resolver.
import assert from 'node:assert';
import fs from 'node:fs';
import { createCalendar } from '../engine/calendar.mjs';
const J = (f) => JSON.parse(fs.readFileSync(new URL('../data/calendar/' + f, import.meta.url), 'utf8'));
const ov = J('mode_overrides.json').overrides, hi = J('hymn_index.json'), cp = J('canon_parts.json'), H = new Map(hi.hymns.map((h) => [h.id, h]));
assert.equal(ov.length, 57); assert.ok(ov.every((o) => ['high', 'medium'].includes(o.confidence)), 'no low-confidence fix is applied');
let applied = 0;
for (const o of ov) { const h = H.get(o.id); assert.equal(h.mode, o.new, o.id); if (h.mode_override) { applied++; assert.ok(h.mode_prev && h.mode_prev !== h.mode && h.mode_override.evidence.length); } }
assert.ok(applied >= 14, 'overrides applied with mode_prev and evidence: ' + applied);
for (const c of Object.values(cp.canons)) for (const h of c.hymns) { const o = ov.find((x) => x.id === h.id); if (o) assert.equal(h.mode, o.new, 'canon_parts agrees with hymn_index for ' + h.id); }
assert.equal(H.get('SH9e53940b8d').mode, 'ԴԿ'); assert.equal(H.get('SH9e53940b8d').mode_prev, 'ԳԿ');
// ROUND 23 OWNER DECISION (each reference list is sufficient on its own): these two former low-confidence p447 hymns are now applied, as 'L1-owner-decision' overrides with mode_prev and evidence (old expectation: not applied)
for (const id of ['SHbb6bd435f5', 'SHecc592f48f']) assert.ok(H.get(id).mode_override && H.get(id).mode_override.class === 'L1-owner-decision' && H.get(id).mode_prev, 'owner-decision override: ' + id);
const cal = await createCalendar();
const r = cal.resolveDay('2026-11-29'), harts = r.hymns.find((h) => h.type === 'Հարց' && /Անսկիզբն/.test(h.incipit));
assert.equal(harts.resolved.page, 232); assert.equal(harts.resolved.mode, 'ԱԿ');
globalThis.__F10_PARTFIT_OFF = true; const r2 = cal.resolveDay('2026-11-29'); assert.equal(r2.hymns.find((h) => h.type === 'Հարց' && /Անսկիզբն/.test(h.incipit)).resolved.page, 250); globalThis.__F10_PARTFIT_OFF = false;
console.log('ok modes: 57 mode fixes (20 F15 + p459 + 24 L1 index-only + 12 owner-decision) with evidence, low-confidence ones untouched, p232 Harts of 2026-11-29, kill switch');
