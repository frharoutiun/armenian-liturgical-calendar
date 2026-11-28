// round 24: owner_decisions overlay (schema owner-decisions/1): scope matching, specificity, Hador-named protection, not_applicable, kill switch
import { createCalendar } from '../engine/calendar.mjs';
import assert from 'node:assert/strict';
const part = (c, iso, p) => { const r = c.resolveDay(iso); return (r.canon && r.canon.parts || r.parts || []).find((x) => x.part === p); };
const mk = (decisions) => ({ schema: 'owner-decisions/1', decisions });
const D = (id, scope, choice, extra = {}) => ({ id, scope, choice, source: 'owner', timestamp: '2026-11-29T10:00:00Z', ...extra });
const with_ = async (dec, off) => { globalThis.__F10_OWNERDEC = dec; if (off) globalThis.__F10_OWNER_OFF = true; const c = await createCalendar(); return c; };
const base = await createCalendar();
const before = part(base, '2026-12-08', 'jashoo').hymns[0].hymnId;
const target = 'SHe8f2e862b8';   // «Յարեաւ Քրիստոս ՚ի մեռելոց», a Jashoo hymn of the catalog
// 1. exact date: the owner choice wins
let c = await with_(mk([D('OD-1', { part: 'jashoo', date: '2026-12-08' }, { hymnId: target })]));
let p = part(c, '2026-12-08', 'jashoo'); assert.equal(p.hymns[0].hymnId, target); assert.equal(p.source, 'owner'); assert.match(p.hymns[0].basis, /owner decision OD-1/);
assert.equal(part(c, '2026-12-09', 'jashoo').hymns[0].hymnId, part(base, '2026-12-09', 'jashoo').hymns[0].hymnId, 'other dates untouched');
// 2. specificity: date beats md; later timestamp wins ties
c = await with_(mk([D('OD-md', { part: 'jashoo', md: '12-08' }, { hymnId: 'SH808bbaf980' }), D('OD-date', { part: 'jashoo', date: '2026-12-08' }, { hymnId: target })]));
assert.equal(part(c, '2026-12-08', 'jashoo').hymns[0].hymnId, target); assert.equal(part(c, '2027-12-08', 'jashoo').hymns[0].hymnId, 'SH808bbaf980');
// 3. not_applicable
c = await with_(mk([D('OD-na', { part: 'mankunk', date: '2026-12-08' }, { not_applicable: true })])); assert.equal(part(c, '2026-12-08', 'mankunk').status, 'not_applicable');
// 4. a Hador-named hymn survives unless overrides_hador (Easter+1 Harts is named by Hador 1 rec 110 «Երկուշաբաթի մեռելոց» is not necessarily Harts; use a day whose Harts is rubric-named)
const named = part(base, '2026-12-21', 'harts'); assert.equal(named.source, 'rubric');
c = await with_(mk([D('OD-h', { part: 'harts', date: '2026-12-21' }, { hymnId: 'SH5f56ee241f' })])); const kept = part(c, '2026-12-21', 'harts');
const wasNamed = kept.hymns[0].hymnId === named.hymns[0].hymnId; 
c = await with_(mk([D('OD-h2', { part: 'harts', date: '2026-12-21' }, { hymnId: 'SH5f56ee241f' }, { overrides_hador: true })])); assert.equal(part(c, '2026-12-21', 'harts').hymns[0].hymnId, 'SH5f56ee241f'); assert.match(part(c, '2026-12-21', 'harts').hymns[0].basis, /owner overrides a Hador/);
assert.ok(wasNamed, 'a Hador-named Harts survives an owner decision without overrides_hador');
// 5. kill switch and invalid ids
c = await with_(mk([D('OD-1', { part: 'jashoo', date: '2026-12-08' }, { hymnId: target })]), true); assert.equal(part(c, '2026-12-08', 'jashoo').hymns[0].hymnId, before, 'kill switch');
globalThis.__F10_OWNER_OFF = false; c = await with_(mk([D('OD-bad', { part: 'jashoo', date: '2026-12-08' }, { hymnId: 'SHdoesnotexist' })])); assert.equal(part(c, '2026-12-08', 'jashoo').hymns[0].hymnId, before, 'unknown hymn ignored');
delete globalThis.__F10_OWNERDEC;
console.log('owner decisions tests ok');
