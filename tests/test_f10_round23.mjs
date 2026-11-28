// Round 23: L1 sweep integration. R-ORH-SAINT-NOCUE: a saint day with no Hador-named Orhnutyun takes the martyrs' series of the day's mode.
import assert from 'node:assert';
import { createCalendar } from '../engine/calendar.mjs';
const cal = await createCalendar();
const orh = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'orhnutyun').hymns[0].page;
assert.equal(orh(cal, '2026-09-24'), 439, 'hierarchs of 24 Sept: the martyrs\' series of the day\'s mode (ԳՁ, «Զարիական մահ» p439), as the 2015 directory prints');
globalThis.__F10_ORHNOCUE_OFF = true; assert.notEqual(orh(await createCalendar(), '2026-09-24'), 439); globalThis.__F10_ORHNOCUE_OFF = false;
// ER-J1 (default ON since round 24: the BK member is decided: «Յիշեա զմեզ» p303): changes days of 2027 and has a kill switch
const jas = (c, iso) => { const p = c.resolveDay(iso).canon.parts.find((x) => x.part === 'jashoo'); return p && p.hymns[0] ? p.hymns[0].page : null; };
let onDiff = 0; for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2028, 0, 1); t += 864e5) { const iso = new Date(t).toISOString().slice(0, 10); globalThis.__F10_ERJ1_OFF = false; const a = jas(cal, iso); globalThis.__F10_ERJ1_OFF = true; const b = jas(cal, iso); globalThis.__F10_ERJ1_OFF = false; if (a !== b) onDiff += 1; }
assert.ok(onDiff >= 8, 'ER-J1 changes days of 2027 (' + onDiff + ')');
// ER-J2 / J4 / J5 differences exist in 2027-2030 (named-opening head, prophets, ascetics); their switches restore the old picks
const jp = (c, iso) => { const p = c.resolveDay(iso).canon.parts.find((x) => x.part === 'jashoo'); return p && p.hymns[0] ? p.hymns[0].hymnId : null; };
let found = 0; for (const f of ['__F10_ERJ2_OFF', '__F10_ERJ4_OFF']) { let diff = false; for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2029, 0, 1) && !diff; t += 864e5) { const iso = new Date(t).toISOString().slice(0, 10); const a = jp(cal, iso); globalThis[f] = true; const b = jp(cal, iso); globalThis[f] = false; if (a !== b) diff = true; } if (diff) found += 1; }
assert.equal(found, 2, 'ER-J2 and J4 each change at least one day of 2027-2028 and have a working kill switch');
// pass 6: ER-J5 (ascetics) rests on one year (2016) and is OPT-IN: switching it ON changes at least one day of 2027-2029
{ let d5 = false; for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2030, 0, 1) && !d5; t += 864e5) { const iso = new Date(t).toISOString().slice(0, 10); delete globalThis.__F10_ERJ5_ON; const a = jp(cal, iso); globalThis.__F10_ERJ5_ON = true; const b = jp(cal, iso); delete globalThis.__F10_ERJ5_ON; if (a !== b) d5 = true; } assert.ok(d5, 'ER-J5 opt-in changes at least one day'); }
// pointer over the learned label table in its windows (penitence offset 100..240, martyrs 165..200)
const hh = (c, iso) => { const p = c.resolveDay(iso).canon.parts.find((x) => x.part === 'harts'); return p && p.hymns[0] ? p.hymns[0].hymnId : null; };
let wdiff = 0; for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2028, 0, 1); t += 864e5) { const iso = new Date(t).toISOString().slice(0, 10); globalThis.__F10_PTRWIN_OFF = false; const a = hh(cal, iso); globalThis.__F10_PTRWIN_OFF = true; const b = hh(cal, iso); globalThis.__F10_PTRWIN_OFF = false; if (a !== b) wdiff += 1; }
assert.ok(wdiff >= 3, 'the pointer windows change days of 2027 (' + wdiff + ')');
// martyrs pointer E1 / E2 / E4: each switch changes days of 2026-2028 (fresh calendars: the martyrs scan is memoised per calendar)
const yearHarts = async (flag) => { globalThis[flag] = true; const c = await createCalendar(); const out = []; for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 864e5) out.push(hh(c, new Date(t).toISOString().slice(0, 10))); globalThis[flag] = false; return out; };
const baseH = await yearHarts('__F10_NEVER'); let mg = 0;
for (const f of ['__F10_MRTCUE_OFF', '__F10_MRTE2_OFF', '__F10_MRTE4_OFF']) { const alt = await yearHarts(f); if (alt.some((x, i) => x !== baseH[i])) mg += 1; }
assert.equal(mg, 3, 'E1, E2 and E4 each change days of 2026-2028');
// E5 / Friday swap: from 2026 the Friday cycle without the older editions' swap outranks the learned table (2026-06-19 prints ԲԿ = book order)
assert.equal(cal.resolveDay('2026-06-19').canon.parts.find((x) => x.part === 'harts').hymns[0].mode, 'ԲԿ');
// new Hampartsi / Mankunk rules each change days of 2027-2028 and have a working switch
const part2 = (c, iso, pt) => { const p = c.resolveDay(iso).canon.parts.find((x) => x.part === pt); return p && p.hymns[0] ? p.hymns[0].hymnId : null; };
for (const [f, pt] of [['__F10_MARTSET_OFF', 'hampartsi'], ['__F10_MKFRI_OFF', 'mankunk'], ['__F10_MKSAINT_OFF', 'mankunk']]) { let diff = false; for (let t = Date.UTC(2027, 0, 1); t < Date.UTC(2029, 0, 1) && !diff; t += 864e5) { const iso = new Date(t).toISOString().slice(0, 10); globalThis[f] = false; const a = part2(cal, iso, pt); globalThis[f] = true; const b = part2(cal, iso, pt); globalThis[f] = false; if (a !== b) diff = true; } assert.ok(diff, f + ' changes a day of 2027-2028'); }
// Hampartsi Sunday: counted from the previous Easter (Dec-Feb Sundays) and the displaced-turn chain; each switch changes days of 2026-2028 (fresh calendars)
const hampYear = async (flag) => { globalThis[flag] = true; const c = await createCalendar(); const out = []; for (let t = Date.UTC(2026, 0, 1); t < Date.UTC(2029, 0, 1); t += 864e5) out.push(part2(c, new Date(t).toISOString().slice(0, 10), 'hampartsi')); globalThis[flag] = false; return out; };
const baseHamp = await hampYear('__F10_NEVER'); for (const f of ['__F10_SUNPREV_OFF', '__F10_SUNCHAIN_OFF']) { const alt = await hampYear(f); assert.ok(alt.some((x, i) => x !== baseHamp[i]), f + ' changes a day'); }
// R-ANNUN-ORH: 7 April (not a Sunday) takes the night Orhnutyun p16
const orhp = (c, iso) => c.resolveDay(iso).canon.parts.find((x) => x.part === 'orhnutyun').hymns[0].page;
assert.equal(orhp(cal, '2028-04-07'), 16); globalThis.__F10_ANNUN_OFF = true; assert.notEqual(orhp(cal, '2028-04-07'), 16); globalThis.__F10_ANNUN_OFF = false;
// data fixes: 2026-01-13 Octave-8 Harts p45 and Palm Sunday Hampartsi p169 (kill switch __F10_DATAFIX_OFF)
const pg = (c, iso, pt) => { const p = c.resolveDay(iso).canon.parts.find((x) => x.part === pt); return p && p.hymns[0] ? p.hymns[0].page : null; };
assert.equal(pg(cal, '2026-01-13', 'harts'), 45); globalThis.__F10_DATAFIX_OFF = true; assert.notEqual(pg(cal, '2026-01-13', 'harts'), 45); globalThis.__F10_DATAFIX_OFF = false;
// reversible catalog split: the Der Hergnits carved out of the Voghormya SH3af991f04c (p158) serves 2026-01-14
assert.equal(pg(cal, '2026-01-14', 'der_hergnits'), 158); globalThis.__F10_SPLIT_OFF = true; const calS = await createCalendar(); assert.notEqual(pg(calS, '2026-01-14', 'der_hergnits'), 158); globalThis.__F10_SPLIT_OFF = false;
// names flag: default off changes nothing; on fills an empty name (2026-01-01 New Year)
const nm = (c, iso) => (c.resolveDay(iso).commemorations || []).map((x) => x.english || '').join('|');
globalThis.__F10_NAMES_OFF = true; const calOff = await createCalendar(); globalThis.__F10_NAMES_OFF = false;
assert.equal(nm(calOff, '2027-07-20').includes('Prophets'), false, 'names off: empty');
assert.ok(nm(cal, '2027-07-20').includes('Prophets'), 'sourced name on by default (Twelve Prophets)');
assert.ok(!nm(cal, '2026-01-01').includes('New Year'), 'provisional New Year not shown by default');
globalThis.__F10_NAMES_PROV_ON = true; const calP = await createCalendar(); globalThis.__F10_NAMES_PROV_ON = false;
assert.ok(nm(calP, '2026-01-01').includes('New Year'), 'provisional behind __F10_NAMES_PROV_ON');
console.log('ok round 23: R-ORH-SAINT-NOCUE, ER-J1 opt-in, ER-J2/J4/J5, pointer windows, martyrs E1/E2/E4, E5 Friday cycle');
// round 24: Easter+11 Hampartsi «Քրիստոս յարեաւ» p200 carved from block SHc82804515f (take_ids split) and used by DF-easter11-hamp
{ const c = await createCalendar(); const r = c.resolveDay('2026-04-16'); const p = (r.canon && r.canon.parts || r.parts || []).find((x) => x.part === 'hampartsi');
  assert.equal(p.hymns[0].page, 200); assert.ok(/Քրիստոս յարեաւ/.test(p.hymns[0].incipit)); globalThis.__F10_SPLIT_OFF = true; const c2 = await createCalendar(); const r2 = c2.resolveDay('2026-04-16'); const p2 = (r2.canon && r2.canon.parts || r2.parts || []).find((x) => x.part === 'hampartsi'); globalThis.__F10_SPLIT_OFF = false;
  assert.ok(!(p2.hymns[0] && p2.hymns[0].page === 200 && /Քրիստոս յարեաւ/.test(p2.hymns[0].incipit)), 'split off: no carved hymn'); }
