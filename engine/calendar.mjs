// Armenian liturgical calendar: browser + node API. Wraps the calgen rules engine (engine/calgen) and links its output to
// the Jashots readings index and the Sharagnots hymn index (data/calendar/*.json).
//
//   const cal = await createCalendar();            // browser: fetches ./calgen/rulebook/* and ../data/calendar/*
//   const day = cal.resolveDay('2027-03-28');      // any civil date, years 1583-9999; or {y,m,d}; a Date is read as its LOCAL civil date
//
// Dates are civil dates (no clock, no time zone): a typed date never shifts, whatever the viewer's zone.
import { initEngine, resolveDay as engineResolveDay } from './calgen/engine/day.mjs';
import * as core from './calgen/engine/core.mjs';
import { loadRulebook } from './calgen/engine/ctx.mjs';
import { attachBookPages, attachHymnAnchors, displacedRecord } from './bookpages.mjs';   // Jashoo Avedaran (ja / kg) pages of the Jashoo Gospel, from data/calendar/gospel_pages.json
import { createHymnResolver } from './hymns.mjs';
import { refineCanonParts, assembleCanon, partsOfType } from './canon.mjs';
import { ordinaryHymns, regimeClass, featuresOf, sundayHampartsi } from './ordinary.mjs';
import { setCategoryWords } from './category.mjs';
import { octaveCanon, setOctaveConfig } from './octave.mjs';
import { pointerHarts, fridayHarts, eligible as pointerEligible, eligibleJan } from './pointer.mjs';
import { applyCueLines } from './cues.mjs';
import { linkGeneric, categoriesOfNames } from './generic.mjs';
import { applyOverrides, samePage, primaryCanon } from './hymn_refine.mjs';
import { interleave } from '../chant-order.mjs';
import { createChantsDay } from './chants-day.mjs';
import { citationEnglish } from './citations.mjs';
import { readingsForRecords as recReadings } from './calgen/engine/readings.mjs';
import { repairReading, repairBook, bookByNormalizedName, passageOverlap, bookKeyEn } from './validate.mjs';
import { bookEn } from './citations.mjs';

export const SCHEMA = 'liturgical-day/1.0';
export const MIN_YEAR = 1583, MAX_YEAR = 9999;

// ---------- civil date parsing ----------
const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export function parseCivilDate(input) {
  let y, m, d;
  if (input instanceof Date) { y = input.getFullYear(); m = input.getMonth() + 1; d = input.getDate(); }
  else if (input && typeof input === 'object') ({ y, m, d } = input);
  else {
    const s = String(input ?? '').trim();
    const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s), us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
    if (iso) { y = +iso[1]; m = +iso[2]; d = +iso[3]; } else if (us) { m = +us[1]; d = +us[2]; y = +us[3]; }
    else return { error: 'Type a date as YYYY-MM-DD (or M/D/YYYY).' };
  }
  if (![y, m, d].every(Number.isInteger)) return { error: 'The date is not a whole-number year, month and day.' };
  if (y < MIN_YEAR || y > MAX_YEAR) return { error: `The calendar covers years ${MIN_YEAR} to ${MAX_YEAR}.` };
  if (m < 1 || m > 12 || d < 1 || d > dim(y, m)) return { error: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')} is not a real date.` };
  return { y, m, d, iso: `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` };
}

// Shard name of the Armenian Bible text for a book (data/scripture/arak29/t/<slug>.json); the same rule builds the files.
export function arak29Slug(book) {
  return String(book || '').replace(/\s*\(.*$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

// ---------- loaders ----------
async function makeLoader(base) {
  const isFile = base.protocol === 'file:';
  const fs = isFile ? await import('node:fs/promises') : null;
  const { fileURLToPath } = isFile ? await import('node:url') : {};
  return async (rel) => {
    const u = new URL(rel, base);
    if (isFile) return JSON.parse(await fs.readFile(fileURLToPath(u), 'utf-8'));
    const r = await fetch(u);
    if (!r.ok) throw new Error(`${rel}: HTTP ${r.status}`);
    return r.json();
  };
}

// ---------- matching helpers ----------
export function armKey(s) {
  s = String(s || '').toLowerCase().replace(/[^ա-և]/g, '');
  return s.replace(/ը/g, '').replace(/ու/g, 'ւ').replace(/և/g, 'եւ');
}
export function citeKey(c) {
  if (!c || !c.book) return null;
  const a = c.v1 != null ? `${c.ch1}:${c.v1}` : `${c.ch1}`;
  let b = '';
  if (c.ch2 != null && c.ch2 !== c.ch1) b = c.v2 != null ? `-${c.ch2}:${c.v2}` : `-${c.ch2}`;
  else if (c.v2 != null && c.v2 !== c.v1) b = `-${c.v2}`;
  return `${c.book} ${a}${b}`;
}
// Book names differ between sources (I/1 Corinthians, 2 Kings (Armenian: 4 Kingdoms...)): compare on a normalised name.
const BOOK_ALIAS = { 'wisdom of solomon': 'wisdom', 'song of songs': 'song of solomon', 'the song of songs': 'song of solomon', 'canticles': 'song of solomon' };   // F8: the calendar engine and the readings index name these books differently (Wisdom 9:9-12 found no Jashots page)
export function normBook(b) {
  const n = String(b || '').replace(/\s*\(.*$/, '').trim().toLowerCase().replace(/^iii\s/, '3 ').replace(/^ii\s/, '2 ').replace(/^i\s/, '1 ');
  return BOOK_ALIAS[n] || n;
}
// A passage as one or more [start,end] positions on a line (chapter*1000+verse); sources split or merge ranges differently, so compare by overlap.
export function intervals(c) {
  if (!c || !c.book) return [];
  const segs = c.segments && c.segments.length ? c.segments : [c];
  const out = [];
  for (const g of segs) {
    if (g.ch1 == null) continue;
    const a = g.ch1 * 1000 + (g.v1 ?? 1), ch2 = g.ch2 ?? g.ch1, b = ch2 * 1000 + (g.v2 ?? 999);
    out.push([a, Math.max(a, b)]);
  }
  return out;
}
export function overlapFraction(A, B) {            // share of A covered by B
  let tot = 0, cov = 0;
  for (const [a0, a1] of A) { tot += a1 - a0 + 1; for (const [b0, b1] of B) { const lo = Math.max(a0, b0), hi = Math.min(a1, b1); if (hi >= lo) cov += hi - lo + 1; } }
  return tot ? Math.min(1, cov / tot) : 0;
}
export function samePassage(c1, c2, min = 0.5) {
  if (normBook(c1.book) !== normBook(c2.book)) return false;
  const A = intervals(c1), B = intervals(c2);
  return overlapFraction(A, B) >= min || overlapFraction(B, A) >= min;
}
const MODE_ALIASES = { 'ԱՁ': 'ԱՁ', 'ԱԿ': 'ԱԿ' };
const normMode = (m) => String(m || '').replace(/[^Ա-Ֆա-և]/g, '').toUpperCase();

const CLASS_LABEL = { jashoo: 'Divine Liturgy (Synaxis, Jashoo)', other: 'Other service', unclassified: 'Unclassified' };

export async function createCalendar(opts = {}) {
  const base = opts.baseUrl ? new URL(opts.baseUrl) : new URL('./', import.meta.url);
  const dataBase = opts.dataUrl ? new URL(opts.dataUrl) : new URL('../data/calendar/', import.meta.url);
  const loadRb = await makeLoader(new URL('./calgen/rulebook/', base));
  const loadData = await makeLoader(dataBase);
  await initEngine();
  const rb = await loadRulebook(loadRb);
  const ptrTable = globalThis.__F10_PTR || await loadData('harts_pointers.json').catch(() => null);   // F10 round 2: running pointer of the penitence Harts
  // round 23, R-PENIT-CUE-DAYSET (L1 sweep harts1): day set of the penitence-Harts pointer = every non-Friday day whose Hador 1 record carries the Harts cue «ապաշխարութեան» (recs 171, 287, 294 ..., 382-385). Measured held-out: the cue day set alone Harts 88.1 -> 85.2 (with the windows 83.6), so it is OPT-IN (__F10_PENCUE_ON, with jan_start 35).
  const penCueOf = (dy) => (dy.records || []).some((o) => { const rec = rb.H1.get(o); return !!rec && (rec.hymns || []).some((h) => partsOfType(h.canon_type).includes('harts') && armKey(h.incipit || '').startsWith(armKey('ապաշխար'))); });
  const ptrYears = new Map();   // year -> ISO dates of the eligible days (counted from the week of Pentecost)
  const ptrDays = (year) => { if (!ptrYears.has(year)) { const out = []; for (let m = 1; m <= 12; m++) for (let dd = 1; dd <= 31; dd++) { if (new Date(Date.UTC(year, m - 1, dd)).getUTCMonth() !== m - 1) continue; const dy = engineResolveDay(rb, core.utc(year, m, dd)); dy.penitCue = penCueOf(dy); if (pointerEligible(dy)) out.push(dy.date); } ptrYears.set(year, out); } return ptrYears.get(year); };
  setCategoryWords(await loadData('category_words.json').catch(() => null) || { priority: [], name_words: {}, hymn_cue_words: {} });   // F10 round 5: derived category per commemoration
  setOctaveConfig(await loadData('octave_families.json').catch(() => null));   // F10 round 6
  let harts9 = null; let hnIdx = null;
  let canonOfMap = null; const canonOf = (id) => { if (!canonOfMap) { canonOfMap = new Map(); for (const [cid, c] of Object.entries(refinedCanons.canons || {})) for (const h of c.hymns || []) if (!canonOfMap.has(h.id)) canonOfMap.set(h.id, cid); } return canonOfMap.get(id); };
  const sitSets = globalThis.__F10_SITSET || await loadData('situation_sets.json').catch(() => null);   // F10 round 12: situation-consensus table
  const hymnAnchors = await loadData('hymn_anchors.json').catch(() => null);   // position of each hymn's first line on its Sharagnots page
  const gospelPages = await loadData('gospel_pages.json').catch(() => null);   // ja / kg pages of the Jashoo Gospel (engine/bookpages.mjs)
  const metsFeast = globalThis.__F10_METSFEAST || await loadData('mets_feast.json').catch(() => null);   // F10 round 10: R-METS-FEAST
  const inheritPrint = globalThis.__F10_INHPRINT || await loadData('inherit_print.json').catch(() => null);   // F10 round 19: commemorations whose own Voghormya / Der Hergnits the directories print
  const ownerDecisions = globalThis.__F10_OWNERDEC || (!globalThis.__F10_OWNER_OFF ? await loadData('owner_decisions.json').catch(() => null) : null);   // round 24: optional owner overlay (docs: output/site_build/L1_sweep/OWNER_DECISIONS_SCHEMA.md)   // round 23: L1 sweep data fixes
  const ownerOps = (ownerDecisions && ['owner-decisions/1', 'owner-decisions/2'].includes(ownerDecisions.schema) && Array.isArray(ownerDecisions.decisions) && !globalThis.__F10_OWNER_OFF) ? ownerDecisions.decisions.filter((d) => d && d.source === 'owner') : [];
  const opsOf = (kind) => ownerOps.filter((d) => d.kind === kind);
  // owner-decisions/2 kind 'switch': a whitelisted engine switch set at load (explicit globalThis settings win). Flags in OWNER_SWITCHES only.
  { const OWNER_SWITCHES = new Set(['__F10_MARTSET_OFF', '__F10_NAMEDOWN_ON', '__F10_PYFRI_OFF', '__F10_AGHNEXT_OFF', '__F10_NAMES_PROV_ON', '__F10_NAMES_OFF', '__F10_DISPSERIES_OFF', '__F10_EVELIST_OFF', '__F10_COLL_SECOND_ON', '__F10_COMPOSED_OFF', '__F10_ERJ6_ON', '__F10_PENCUE_ON', '__F10_ERJ1_EXC_ON', '__F10_MKCROSS_OFF', '__F10_SUNBETWEEN_OFF', '__F10_FRIE5C_OFF', '__F10_ED2026_OFF', '__F10_JNAMED_OFF', '__F10_READCORR_OFF', '__F10_ANNUNSUN_ON', '__F10_ERJ5_ON', '__F10_REGJAN_ON', '__F10_SUNJASH_ON', '__F10_SUNTYPEONLY_ON', '__F10_DF_ENABLE_DISABLED']);
    for (const d of opsOf('switch')) { const fl = d.choice && d.choice.flag; if (OWNER_SWITCHES.has(fl) && globalThis[fl] === undefined) globalThis[fl] = d.choice.value !== false; } }
  const sundaySeries = globalThis.__F10_SUNDAY || await loadData('sunday_series.json').catch(() => null);   // F10 round 8
  const regimeTable = globalThis.__F10_REGIME || await loadData('hador_regime.json').catch(() => null);   // F10 round 3: Hador weekday regime
  const janYears = new Map(); const janDaysOf = (year) => { if (!janYears.has(year)) { const out = []; for (let m = 1; m <= 3; m++) for (let dd = 1; dd <= 31; dd++) { if (new Date(Date.UTC(year, m - 1, dd)).getUTCMonth() !== m - 1) continue; const dy = engineResolveDay(rb, core.utc(year, m, dd)); dy.penitCue = penCueOf(dy); if (eligibleJan(dy)) out.push(dy.date); } janYears.set(year, out); } return janYears.get(year); };
  // F10 round 22, the year scrub (tools/year_scrub.py): data/calendar/year_overlays/<year>.json = the confident printed picks of that year's Օրացոյց. Kill switch __F10_SCRUB_OFF; tests inject globalThis.__F10_OVERLAYS = { year: overlay }.
  const overlaysLoaded = {}; { const idx = await loadData('year_overlays/index.json').catch(() => null); for (const yy of (idx && idx.years) || []) overlaysLoaded[yy] = await loadData(`year_overlays/${yy}.json`).catch(() => null); }
  const overlayOf = (y) => (globalThis.__F10_SCRUB_OFF || globalThis.__F10_OFF) ? null : ((globalThis.__F10_OVERLAYS && globalThis.__F10_OVERLAYS[y]) || overlaysLoaded[y] || null);
  const ovPick = (iso, part) => { const o = overlayOf(+String(iso).slice(0, 4)); const e = o && o.days && o.days[iso] && o.days[iso][part]; return e && e.hymnId ? e : null; };
  const phased = new Map();   // year -> pointer table re-phased from the printed picks (penitence start, January start, Friday phase)
  const ptrTableFor = (y) => {
    if (!ptrTable || !overlayOf(y)) return ptrTable;
    if (phased.has(y)) return phased.get(y);
    const major = (arr, min) => { const c = new Map(); for (const v of arr) c.set(v, (c.get(v) || 0) + 1); let best = null, n = 0; for (const [v, k] of c) if (k > n) { best = v; n = k; } return n >= min ? best : null; };
    const pen = ptrTable.penitential, pl = ((!globalThis.__F10_PEN41_OFF && pen.st_places41) || pen.st_places38 || pen.st_places || pen.places), N = pl.length, idxOf = new Map(); pl.forEach((e, i) => { if (e.hymnId && !idxOf.has(e.hymnId)) idxOf.set(e.hymnId, i); });
    const keyIdx = new Map(); pl.forEach((e, i) => { const hh = e.hymnId && hymnResolver.hymnById.get(e.hymnId); if (hh) { const k = armKey(hh.incipit).slice(0, 8) + '|' + normMode(hh.mode); if (!keyIdx.has(k)) keyIdx.set(k, i); } });
    const place = (pk) => { if (idxOf.has(pk.hymnId)) return idxOf.get(pk.hymnId); const hh = hymnResolver.hymnById.get(pk.hymnId); return hh ? (keyIdx.get(armKey(hh.incipit).slice(0, 8) + '|' + normMode(hh.mode)) ?? null) : null; };
    const st = [], jan = [];
    ptrDays(y).forEach((d, k) => { const pk = ovPick(d, 'harts'); const i = pk ? place(pk) : null; if (i != null) st.push(((i - k) % N + N) % N); });
    const pc = ptrDays(y - 1).length; janDaysOf(y).forEach((d, j) => { const pk = ovPick(d, 'harts'); const i = pk ? place(pk) : null; if (i != null) jan.push(((i - (pc + j)) % N + N) % N); });
    const f = ptrTable.friday, flist = (f && f.list) || [], fidx = new Map(); flist.forEach((e, i) => { if (e.hymnId && !fidx.has(e.hymnId)) fidx.set(e.hymnId, i); });
    const fr = [], easter = core.easter(y), pe = core.easter(y - 1), o = overlayOf(y);
    if (f && o && o.days) for (const [iso, parts] of Object.entries(o.days)) { const pk = parts.harts; if (!pk || !fidx.has(pk.hymnId)) continue; const t = Date.parse(iso + 'T00:00:00Z'); if (new Date(t).getUTCDay() !== 5) continue; const eo = Math.round((t - easter) / 864e5); const after = eo >= f.eoMinAfterPentecost, before = eo < f.eoMaxBefore; if (!after && !before) continue; const base = (after ? easter : pe) + 54 * 864e5; const k = Math.floor((t - base) / (7 * 864e5)); if (k < 0) continue; fr.push((((fidx.get(pk.hymnId) - k) % 8) + 8) % 8); }
    const sp = major(st, 3), jp = major(jan, 2), fp = major(fr, 3);
    const out = { ...ptrTable, penitential: { ...pen, ...(sp != null ? { st_start: sp } : {}), ...(jp != null ? { jan_start: jp } : {}) }, friday: f ? { ...f, ...(fp != null ? { phase: fp } : {}) } : f, _rephased: { penitence_start: sp, january_start: jp, friday_phase: fp, votes: { penitence: st.length, january: jan.length, friday: fr.length } } };
    phased.set(y, out); return out;
  };
  const mrtYears = new Map();   // F10 round 3: R-MRT-POINTER, per year: the days that consume a step of the martyrs' Harts cycle and the days where Hador 2 / Hador 1 name a hymn of the cycle (anchors)
  const mrtScan = (year, early) => {
    const ck = early ? 'e' + year : year;
    if (mrtYears.has(ck)) return mrtYears.get(ck);
    // round 24, R-MRT-SAINT-NOHARTS-STEP (L1 p2_harts): saints whose Hador record has no Harts (recs 23 Vahan of Goghtn, 27 Eugenia, 29 Eugenius) count as steps of the martyrs cycle (2020 prints one unbroken +1 chain Jan 21-Feb 17). Kill switch __F10_MRTNOHARTS_OFF.
    const cyc = ptrTable.martyrs.cycle.map((e) => e.hymnId), own = new Set(ptrTable.martyrs.own.map((e) => e.hymnId).filter(Boolean)), days = [];
    // round 21: an own-day Harts is recognised by its OPENING as well as its id (the same opening is printed in several canons: 2026-02-02 «Զինուորութիւնք» was counted as a step of the cycle and every later martyrs day came one place late). Kill switch __F10_MRTOWNKEY_OFF.
    const ownKeys = new Set(globalThis.__F10_MRTOWNKEY_OFF ? [] : [...own].map((id) => { const hh = hymnResolver.hymnById.get(id); return hh ? armKey(hh.incipit).slice(0, 8) : null; }).filter(Boolean));
    globalThis.__F10_MRT_SCAN = true;
    try {
      for (let m = 1; m <= 12; m++) for (let dd = 1; dd <= 31; dd++) {
        if (new Date(Date.UTC(year, m - 1, dd)).getUTCMonth() !== m - 1) continue;
        const iso = `${year}-${String(m).padStart(2, '0')}-${String(dd).padStart(2, '0')}`, r = resolve(iso);
        if (r.easterOffset == null || (early ? (r.easterOffset >= ptrTable.martyrs.eoMin || r.easterOffset > -49) : r.easterOffset < ptrTable.martyrs.eoMin)) continue;
        // round 23, E1 (L1 sweep harts2): Hador 1 gives these days only the KIND cue «Հարց մարտիրոսաց»; the cue is never an anchor or an own-day marker (it resolved to the first hymn of the section, e.g. the own-day «Զինուորութիւնք», and the day was then counted as no step), and the day takes one step whatever its Orhnutyun source. Kill switch __F10_MRTCUE_OFF.
        const bareCue = (h) => !globalThis.__F10_MRTCUE_OFF && partsOfType(h.type).includes('harts') && armKey(h.incipit || '').startsWith(armKey('մարտիր')), cueDay = !globalThis.__F10_MRTCUE_OFF && (r.hymns || []).some(bareCue);
        const otherCue = !globalThis.__F10_MRTE2_OFF && (r.hymns || []).some((h) => !/^rule /.test(h.source || '') && partsOfType(h.type).includes('harts') && !bareCue(h) && !h.resolved && armKey(h.incipit || '').length >= 4);   // round 23, E2: a Hador Harts cue that names another kind or a non-cycle opening (rec 360 «զԵօթանասնիցն ասա», Cornelius and the Seventy) takes no step. Kill switch __F10_MRTE2_OFF.
        const orh = r.canon.parts.find((x) => x.part === 'orhnutyun'), isM0 = cueDay || !!orh && orh.orhOldKind !== undefined ? (orh.orhOldKind === 'martyrs' || (!globalThis.__F10_MRTPEN_OFF && orh.orhOldKind === 'penitential' && ((r.commemorations || [])[0] || {}).kind === 'saints_group')) : !!orh && (orh.source === 'orhnutyun_series_martyrs' || (!globalThis.__F10_MRTPEN_OFF && orh.source === 'orhnutyun_series_penitential' && ((r.commemorations || [])[0] || {}).kind === 'saints_group'));   // round 21: a martyrs/common-saints day inside a fast takes the penitential Orhnutyun (rec 33) but its Harts still takes a step of the cycle (2026-09-22): kill switch __F10_MRTPEN_OFF
        const isM = (!globalThis.__F10_MRTCUEFIX_OFF && cueDay) || isM0;   // pass 4: a day whose Hador Harts is the bare martyrs cue takes a step even when the Orhnutyun source is not a martyrs/penitential series
        const named = (r.hymns || []).find((h) => !/^rule /.test(h.source || '') && !bareCue(h) && h.resolved && ['linked_exact', 'linked_section'].includes(h.status) && partsOfType(h.type).includes('harts') && (globalThis.__F10_MRTANCH_OFF || h.status === 'linked_exact' || String(h.source).startsWith('hador2')) && (cyc.includes(h.resolved.hymnId) || own.has(h.resolved.hymnId) || ownKeys.has(armKey(h.resolved.incipit || '').slice(0, 8))));   // round 18: an anchor is a Harts whose OPENING is named (linked_exact); the generic cue «Մարտիրոսաց» of Hador 1 resolved to the first item of the cycle and reset the pointer on every martyrs' day (kill switch __F10_MRTANCH_OFF)
        const ovp = ovPick(iso, 'harts'), ovh = ovp && hymnResolver.hymnById.get(ovp.hymnId), ovPlace = ovp && cyc.includes(ovp.hymnId) ? cyc.indexOf(ovp.hymnId) : null, ovOwn = !!(ovp && (own.has(ovp.hymnId) || (ovh && ownKeys.has(armKey(ovh.incipit || '').slice(0, 8)))));   // round 22: a printed Harts that is a member of the cycle re-phases the pointer
        days.push({ iso, isM: (isM || (!globalThis.__F10_MRTNOHARTS_OFF && (r.records || []).some((o) => o === 23 || o === 27 || o === 29) && !(r.hymns || []).some((h) => !/^rule /.test(h.source || '') && partsOfType(h.type).includes('harts')))) && !otherCue, place: ovPlace != null ? ovPlace : named && cyc.includes(named.resolved.hymnId) ? cyc.indexOf(named.resolved.hymnId) : null, own: ovOwn || !!(named && (own.has(named.resolved.hymnId) || ownKeys.has(armKey(named.resolved.incipit || '').slice(0, 8)))) || (ownKeys.size > 0 && (r.hymns || []).some((h) => !/^rule /.test(h.source || '') && !bareCue(h) && h.resolved && ['linked_exact', 'linked_section'].includes(h.status) && partsOfType(h.type).includes('harts') && (ownKeys.has(armKey(h.incipit || '').slice(0, 8)) || ownKeys.has(armKey(h.resolved.incipit || '').slice(0, 8))))) });
      }
    } finally { globalThis.__F10_MRT_SCAN = false; }
    mrtYears.set(ck, days); return days;
  };
  const mrtPointer = (iso, y) => {
    if (globalThis.__F10_OFF || globalThis.__F10_PTR_OFF || globalThis.__F10_MRT_OFF || globalThis.__F10_MRT_SCAN || !ptrTable || !ptrTable.martyrs || !ptrTable.martyrs.enabled) return null;
    // round 20 (Hador 2 preface, item 4): the order of the Harts of the martyrs is counted on from the previous year through the new year (Nativity) to Bun Barekendan: the pointer of the days before Easter+eoMin continues the chain of the previous year's days. Kill switch __F10_MRTCARRY_OFF.
    const eo0 = Math.round((Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) - core.easter(y)) / 864e5);
    const carry = !globalThis.__F10_MRTCARRY_OFF && eo0 < ptrTable.martyrs.eoMin && eo0 <= -49;
    const days = carry ? mrtScan(y - 1).concat(mrtScan(y, true)) : mrtScan(y), at = days.findIndex((x) => x.iso === iso); if (at < 0 || !days[at].isM || days[at].own || days[at].place != null) return null;
    let steps = 0;
    for (let i = at - 1; i >= 0; i--) { const x = days[i]; if (x.place != null) { const n = ptrTable.martyrs.cycle.length, e = ptrTable.martyrs.cycle[(x.place + steps + 1) % n]; return e && e.hymnId ? { hymnId: e.hymnId, id: 'R-MRT-POINTER', why: `martyrs' Harts: running pointer, ${steps + 1} step(s) after the last day (${x.iso}) that names a hymn of the 12-hymn cycle (Hador 1 ord.178; anchors from Hador 2)`, support: 'directories: 217 of 259 consecutive days step by one (HADOR_RULINGS.md)' } : null; } if (x.isM && !x.own) steps++; }
    return null;
  };
  const ordinaryTable = globalThis.__F10_TABLE || await loadData('ordinary_sets.json').catch(() => ({ rules: [] }));   // F10: hymns by rule where the Tonatsoyts names none
  const svcOver = await loadData('record_service_overrides.json').catch(() => ({ keys: {} }));   // J2 readings audit
  const collisionGov = await loadData('collision_governing.json').catch(() => ({ pairs: [] }));   // J2 readings audit
  const orhSeries = await loadData('orhnutyun_series.json').catch(() => ({ series: {} }));   // F9: the book's penitential and martyrs Orhnutyun by mode
  const chantsRulesData = await loadData('chants_rules.json').catch(() => null), chantTexts = await loadData('chant_texts.json').catch(() => ({ texts: {} }));   // J2: book-rule chants (Zhamagirk tables)
  const chantsDay = createChantsDay(chantsRulesData, chantTexts);
  const [readingsIdx, hymnIdx, recCanons, recService, hymnOpenings, canonParts, canonMarks, chantsLayer, versif, cueLines, hymnAliases, hymnOverrides, chapterVerses, recordSupp] = await Promise.all([
    loadData('readings_index.json').catch(() => ({ keys: {} })), loadData('hymn_index.json').catch(() => ({ hymns: [], sections: [] })), loadData('record_canons.json').catch(() => ({ records: {} })),
    loadData('record_service.json').catch(() => ({ keys: {} })), loadData('hymn_openings.json').catch(() => ({ rows: [] })), loadData('canon_parts.json').catch(() => ({ canons: {} })), loadData('canon_marks.json').catch(() => ({ marks: {} })),
    loadData('chants_layer.json').catch(() => ({ chants: {}, lookup: {} })), loadData('versification.json').catch(() => ({ map: {} })), loadData('cue_lines.json').catch(() => ({ cues: [] })), loadData('hymn_aliases.json').catch(() => ({ aliases: [] })), loadData('hymn_overrides.json').catch(() => ({ overrides: [] })), loadData('chapter_verses.json').catch(() => ({ books: {} })), loadData('record_supplements.json').catch(() => ({ table: {} })),
  ]);
  // pass 5: x.copy = the new hymn is an ADDITIONAL pickable unit (the parent keeps all its stanzas).
  // round 23 (L1 sweep sitedays DHSPLIT): reversible catalog overlay data/calendar/catalog_splits.json: the last stanzas of a hymn become a new hymn of another part (the raw extraction is not edited). Kill switch __F10_SPLIT_OFF.
  if (!globalThis.__F10_SPLIT_OFF) { const sp = await loadData('catalog_splits.json').catch(() => null); for (const x of (sp && sp.splits) || []) for (const c of Object.values(canonParts.canons || {})) { if (globalThis.__F10_SPLITSKIP && String(globalThis.__F10_SPLITSKIP).includes(x.new.id)) break; const i = (c.hymns || []).findIndex((h) => h.id === x.hymnId); if (i < 0) continue; const h = c.hymns[i]; if (!h.stanza_ids || (x.take_last ? h.stanza_ids.length <= x.take_last : !x.take_ids.every((a) => h.stanza_ids.includes(a)))) break;
    const tail = x.take_ids ? h.stanza_ids.filter((a) => x.take_ids.includes(a)) : h.stanza_ids.slice(-x.take_last), nh = { ...h, ...x.new, stanza_ids: tail, part_basis: 'printed category', uni_part: x.new.part, mode: x.new.mode || h.mode }; if (!x.copy) { h.stanza_ids = x.take_ids ? h.stanza_ids.filter((a) => !x.take_ids.includes(a)) : h.stanza_ids.slice(0, -x.take_last); h.pages = [h.page]; } c.hymns.splice(i + 1, 0, nh);
    const hi = (hymnIdx.hymns || []).find((y) => y.id === x.hymnId); if (hi && !(hymnIdx.hymns || []).some((y) => y.id === x.new.id)) { hymnIdx.hymns.push({ ...hi, id: x.new.id, incipit: x.new.incipit, category: x.new.cat, pages: x.new.pages, n_stanzas: tail.length, key: armKey(x.new.incipit) }); if (!x.copy) { hi.n_stanzas = h.stanza_ids.length; hi.pages = [h.page]; } } break; } }
  // owner-decisions/2 kind 'mode': the owner's mode for a catalog hymn (the mode_overrides mechanism: mode_prev, evidence and source 'owner' are kept on the hymn)
  for (const d of opsOf('mode')) { const id = d.scope && d.scope.hymnId, md = d.choice && d.choice.mode; if (!id || !md) continue;
    for (const c of Object.values(canonParts.canons || {})) for (const h of c.hymns || []) if (h.id === id && h.mode !== md) { h.mode_prev = h.mode_prev || h.mode; h.mode = md; h.mode_source = 'owner'; h.mode_evidence = 'owner decision ' + d.id; }
    const hi = (hymnIdx.hymns || []).find((y) => y.id === id); if (hi && hi.mode !== md) { hi.mode_prev = hi.mode_prev || hi.mode; hi.mode = md; hi.mode_source = 'owner'; } }
  const refinedCanons = refineCanonParts(canonParts, canonMarks.marks);
  refinedCanons.canons = applyCueLines(refinedCanons.canons, cueLines);
  const idxByBook = new Map(), idxNorm = new Map();
  for (const [k, e] of Object.entries(readingsIdx.keys || {})) {
    const m = /^(.*?) (\d+(?::\d+)?(?:-\d+(?::\d+)?)?)$/.exec(k); if (!m) continue;
    const cm = /^(\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?$/.exec(m[2]); if (!cm) continue;
    const ch1 = +cm[1], v1 = cm[2] != null ? +cm[2] : null; let ch2 = ch1, v2 = v1;
    if (cm[3] != null) { if (cm[4] != null) { ch2 = +cm[3]; v2 = +cm[4]; } else v2 = +cm[3]; }
    const cit = { book: m[1], ch1, v1, ch2, v2 };
    const b = normBook(m[1]); if (!idxByBook.has(b)) idxByBook.set(b, []);
    idxByBook.get(b).push({ key: k, e, iv: intervals(cit) });
    idxNorm.set(b + ' ' + m[2], e);   // 'I Corinthians' (index) and '1 Corinthians' (calgen) are the same book
  }
  const namesStaged = !globalThis.__F10_NAMES_OFF ? (globalThis.__F10_NAMESTABLE || await loadData('names_table_staged.json').catch(() => null)) : null;   // round 23: staged names table (sourced vs provisional flags kept); display flag __F10_NAMES_ON (default off, for the display-level review)
  const namesByKey = new Map(); for (const en of (namesStaged && namesStaged.entries) || []) if (en.armenian_verbatim && en.english_selected && (!en.provisional || globalThis.__F10_NAMES_PROV_ON || globalThis.__F10_NAMES_ON) && !en.ordinal_qualifier_only && !en.label_is_fragment) namesByKey.set(armKey(en.armenian_verbatim).slice(0, 60), en);
  const dataFixes = globalThis.__F10_DATAFIXES || await loadData('data_fixes_r23.json').catch(() => null);
  // owner-decisions/2 kind 'name': the displayed English of a staged-table name (scope.armenian = the Armenian label/heading; choice.english null = Armenian only, or the owner's own wording)
  for (const d of opsOf('name')) { const k = armKey((d.scope && d.scope.armenian) || '').slice(0, 60); if (!k) continue; if (d.choice && d.choice.english === null) namesByKey.delete(k); else if (d.choice && d.choice.english) namesByKey.set(k, { english_selected: d.choice.english, provisional: false, owner: true }); }
  function indexEntry(r) {
    const k = citeKey(r);
    if (k && readingsIdx.keys[k]) return { exact: true, entries: [readingsIdx.keys[k]] };
    const nk = k && normBook(r.book) + ' ' + k.slice(String(r.book).length + 1);
    if (nk && idxNorm.has(nk)) return { exact: true, entries: [idxNorm.get(nk)] };
    const A = intervals(r), list = idxByBook.get(normBook(r.book)) || [];
    const hit = list.filter((x) => overlapFraction(A, x.iv) >= 0.5 || overlapFraction(x.iv, A) >= 0.5).sort((a, b) => b.e.n - a.e.n).slice(0, 4);
    return hit.length ? { exact: false, entries: hit.map((x) => x.e) } : null;
  }
  const sectionById = new Map((hymnIdx.sections || []).map((s) => [s.id, s]));
  const hymnResolver = createHymnResolver(hymnIdx, hymnOpenings, { partsOfType, aliases: hymnAliases.aliases });

  // One entry per hymn the day appoints. The Hador 1 record and the Hador 2 row often name the same hymn: merge those.
  function hymnsFromResolution(list) {
    const merged = new Map(), order = [];
    for (const h of list) {
      const k = h.resolved ? 'H:' + h.resolved.hymnId : 'U:' + armKey(h.incipit) + '|' + normMode(h.mode) + '|' + h.status;
      if (merged.has(k)) { const m = merged.get(k); if (!m.sources.includes(h.source)) m.sources.push(h.source); continue; }
      const link = h.resolved ? [{ hymnId: h.resolved.hymnId, sectionId: h.resolved.sectionId, sectionTitle: h.resolved.sectionTitle, incipit: h.resolved.incipit, mode: h.resolved.mode, pages: [h.resolved.page], category: null }] : [];
      const o = { source: h.source, sources: [h.source], type: h.type, incipit: h.incipit, mode: h.mode, status: h.status, ...(h.kind ? { kind: h.kind } : {}), resolved: h.resolved, candidates: h.candidates, basis: h.basis, confidence: h.confidence, needsReview: !!h.needsReview, method: h.method || null, specIncipit: h.specIncipit || null, links: link, note: h.resolved ? '' : h.basis };
      merged.set(k, o); order.push(o);
    }
    return order;
  }
  function sharagnotsGroups(hymns) {
    const groups = new Map();
    for (const h of hymns) if (h.resolved) {
      const g = groups.get(h.resolved.sectionId) || { sectionId: h.resolved.sectionId, sectionTitle: h.resolved.sectionTitle, sectionPage: h.resolved.sectionPage, sectionKind: h.resolved.sectionKind, hymns: [] };
      g.hymns.push({ hymnId: h.resolved.hymnId, incipit: h.resolved.incipit, mode: h.resolved.mode, type: h.type, page: h.resolved.page, status: h.status });
      groups.set(h.resolved.sectionId, g);
    }
    return [...groups.values()].sort((x, y) => (x.sectionPage || 0) - (y.sectionPage || 0));
  }

  function serviceFor(reading) {
    const k = citeKey(reading);
    const ie = indexEntry(reading), e = ie && ie.entries[0];
    if (reading.service) {
      const lab = ({ Jashoo: ['jashoo', 'Divine Liturgy (Synaxis)'], Morning: ['other', 'Matins (Morning)'], Evening: ['other', 'Vespers (Evening)'], Night: ['other', 'Night'], Dismissal: ['other', 'Dismissal'] })[reading.service];
      return { class: lab ? lab[0] : 'other', label: lab ? lab[1] : reading.service, basis: 'service printed with the citation in Hador 1', share: 1, confident: true, level: 'printed' };
    }
    // J2 readings audit: the printed Jashoo lists of the directories beat the tables' plurality where they contradict it on every observed day (data/calendar/record_service_overrides.json). Kill switch __J2_SVCOVER_OFF.
    const so = !globalThis.__J2_SVCOVER_OFF && k && svcOver.keys[`${reading.ordinal}|${k}`];
    if (so) return { class: so.class, label: so.label, basis: `printed Jashoo lists of the yearly directories: ${so.evidence.printed_on} of ${so.evidence.directory_days} observed days (${so.evidence.years.join(', ')}); the lectionary-table plurality said otherwise`, share: 1, confident: true, level: 'record+passage:printed_directories', alternatives: so.was.map((c) => ({ class: c[0], label: c[1], n: c[2] })) };
    const rs = k && recService.keys[`${reading.ordinal}|${k}`];
    if (rs) {
      const tot = rs.reduce((a, c) => a + c[2], 0), top = rs[0], share = top[2] / tot;
      return { class: top[0], label: top[1], basis: `observed ${top[2]} of ${tot} appearances of this passage under this Hador 1 record in the 2001-2040 lectionary tables`, share: Math.round(share * 100) / 100, confident: share >= 0.8 && tot >= 2, alternatives: rs.slice(1, 3).map((c) => ({ class: c[0], label: c[1], n: c[2] })), level: 'record+passage' };
    }
    if (!e) return { class: 'unknown', label: 'service not determined', basis: 'this passage is not in the Jashots index', share: null };
    const top = e.classes[0], share = top[2] / e.n;
    const cls = top[0];
    return { class: cls, label: top[1], basis: `observed ${top[2]} of ${e.n} appearances of this passage in the 2001-2040 lectionary tables`, share: Math.round(share * 100) / 100, confident: share >= 0.8, alternatives: e.classes.slice(1, 3).map((c) => ({ class: c[0], label: c[1], n: c[2] })) };
  }

  function versifView(k, r) {
    const v = k && versif.map && versif.map[k];
    const multi = !!(r.segments && r.segments.length > 1);
    if (!v) return { status: 'match', note: multi ? 'compound citation: verse numbers not compared segment by segment' : null, compound: multi };
    return { status: v.status, englishRefShouldBe: v.english_ref_should_be || null, armenianPrinted: v.armenian_printed || null, note: v.note || v.reason || null, compound: multi };
  }
  // F8: a book the engine names differently from the index (Wisdom of Solomon, Song of Songs) keeps the engine's displayed name (citationEn); the index is still used for its page
  function readingView(r, role) {
    const k = citeKey(r), ie = indexEntry(r), e = ie && ie.entries[0];
    return {
      verbatimArmenian: r.verbatim, passage: { book: r.book, ch1: r.ch1, v1: r.v1, ch2: r.ch2, v2: r.v2, segments: r.segments }, citationKey: k, citationEn: e && !BOOK_ALIAS[String(r.book || '').trim().toLowerCase()] ? (ie.exact ? e.citation_en : (globalThis.__R4_OVERLAPCITE_OFF ? ie.entries.map((x) => x.citation_en).join(' + ') : citationEnglish(r))) : citationEnglish(r), citationEnSource: e && !BOOK_ALIAS[String(r.book || '').trim().toLowerCase()] && (ie.exact || globalThis.__R4_OVERLAPCITE_OFF) ? 'jashots index' : 'composed from the parsed passage', citationIndexMatch: ie ? (ie.exact ? 'exact' : 'overlapping passages (the tables split or merge the range differently)') : 'none', book: r.book || null, bookHy: r.book_hy || null, kind: r.kind || null, recordOrdinal: r.ordinal, role: role || null,
      qualifiers: r.qualifiers || [], status: r.status, endPrinted: r.end_source === 'printed', flags: r.flags || [], needsPageCheck: !!(r.flags && r.flags.length) || !!r.reason, reason: r.reason || null,
      service: serviceFor(r),
      // Armenian Bible text (Arak29, 1895) is looked up in this shard by this key; versification is the Armenian-vs-English numbering check
      arak29: k ? { shard: arak29Slug(r.book), key: k } : null,
      versification: versifView(k, r),
      jashots: ie && ie.entries.some((x) => x.chains.length) ? { chains: ie.entries.flatMap((x) => x.chains), introEn: e.intro_en, introHy: e.intro_hy, exact: ie.exact, source: 'FINAL readings tables (Jashots catalog chain ids)' } : null,
    };
  }

  function resolve(input) {
    const p = typeof input === 'string' || input instanceof Date || (input && typeof input === 'object') ? parseCivilDate(input) : { error: 'No date given.' };
    if (p.error) return { schema: SCHEMA, error: p.error };
    const t = core.utc(p.y, p.m, p.d);
    const day = engineResolveDay(rb, t);
    const unresolved = [];
    const items = (day.parsed && day.parsed.items) || [];
    const readings = [], chants = [], secondaryReadings = [];
    // Collision of saint commemorations: when two or more Hador 1 'commemoration' records fall on one day, the readings are those of the FIRST (lowest
    // ordinal = the principal saint of the Taregir date); the others are commemorated but their readings are not read. Evidence: 530 multi-record days of
    // 2001-2040: the first commemoration's readings are in the lectionary tables on 96% of days, a later commemoration's on 0-13% (G2_REPORT.md).
    const dayComm = items.filter((x) => x.role === 'day' && (x.readings || []).length > 0 && rb.H1.get(x.ordinal) && rb.H1.get(x.ordinal).kind === 'commemoration').map((x) => x.ordinal).sort((a, b) => a - b);
    const secondaryComm = new Set(typeof process !== 'undefined' && process.env && process.env.CALGEN_NO_COLLISION === '1' ? [] : (globalThis.__F10_COLL_SECOND_ON ? dayComm.slice(0, -1) : dayComm.slice(1)));
    // J2 readings audit: record PAIRS whose governing member is decided by the printed Jashoo lists / Andy+Vemkar (data/calendar/collision_governing.json), applied on top of the first-commemoration rule. Kill switch __J2_COLLGOV_OFF.
    const pairSecond = new Set();
    if (!globalThis.__J2_COLLGOV_OFF) {
      const present = new Set(items.filter((x) => x.role === 'day' && (x.readings || []).length > 0).map((x) => x.ordinal));
      for (const pr of (collisionGov.pairs || [])) if ((!pr.md || pr.md === String(day.date).slice(5)) && pr.records.every((r) => present.has(r))) for (const r of pr.records) { if (r === pr.governs) secondaryComm.delete(r); else pairSecond.add(r); }
    }
    for (const it of items) {
      const itemViews = (it.readings || []).map((r0) => readingView(((r1) => repairReading(chapterVerses, bookEn(r1.book), r1))(repairBook(chapterVerses, r0)), it.role));
      // An Old Testament reading the Jashots index does not know (the opening Wisdom / Song of Songs reading printed with the 'Առակ' head) belongs to the
      // Divine Liturgy set of the SAME Hador 1 record when that record's other readings are Jashoo: the Jashots prints it in the same 'prophecy' block.
      const hasJashoo = itemViews.some((v) => v.service && v.service.class === 'jashoo');
      if (hasJashoo) for (const v of itemViews) if (v.service && v.service.class === 'unknown' && /Wisdom|Song of|Proverbs|Ecclesiastes/.test(v.book || '')) {
        v.service = { class: 'jashoo', label: 'Divine Liturgy (Synaxis)', basis: 'same Hador 1 record as its Divine Liturgy readings; the Jashots prints this Old Testament reading in the same set', share: null, confident: true, level: 'record-block' };
      }
      // Any other passage the index has never seen: take the class its Hador 1 record siblings agree on (inferred, flagged, never 'confident').
      const known = itemViews.filter((v) => v.service && v.service.class !== 'unknown').map((v) => v.service.class);
      if (known.length && known.every((c) => c === known[0])) for (const v of itemViews) if (v.service && v.service.class === 'unknown') {
        const sib = itemViews.find((x) => x.service && x.service.class === known[0]).service;
        v.service = { class: known[0], label: sib.label, basis: 'passage unknown to the Jashots index; every other reading of the same Hador 1 record is ' + sib.label, share: null, confident: false, level: 'record-block-inferred' };
      }
      for (const v of itemViews) v.record = it.ordinal;   // the Hador 1 record this reading was parsed from (collision-day analysis)
      // readings added after a page break (L1 readings4/5) are looked up in the Gospel page table like supplements (generic key), not under the record: the table was built before they were known
      for (const v of itemViews) if ((v.flags || []).some((f) => /^added_after_page_break/.test(f))) v.recordOrdinal = null;
      if (secondaryComm.has(it.ordinal) || pairSecond.has(it.ordinal)) { for (const v of itemViews) { v.flags = [...new Set([...(v.flags || []), pairSecond.has(it.ordinal) ? 'collision_secondary_pair' : 'collision_secondary_commemoration'])]; secondaryReadings.push(v); } continue; }
      readings.push(...itemViews);
      // round 3: a record the Tonatsoyts leaves silent may carry a chant its linked Jashots call prints (chants_layer.json record_supplement; machine-proposed link, flagged)
      for (const c of [...(it.chants || []), ...(((chantsLayer.record_supplement || {})[String(it.ordinal)]) || [])]) chants.push({ recordOrdinal: it.ordinal, role: it.role, kind: c.kind, service: c.service, verbatim: c.verbatim, incipit: c.incipit, psalm: c.psalm_number, flags: c.flags || [] });
    }
    // round 24, R-FEAST-DISPLACED-SERIES (L1 readings3 RD3-18): on Sep 8 and Nov 21 falling Monday-Friday the weekday record the feast displaces (previous ordinary day + 1) is also read; Vemkar agrees on 11 of 11 days, the reconciled feed lists the series.
    // Not on Saturday or Sunday, not on Dec 9 (Vemkar never appends). Hador 1 is silent: majority-of-sources. Kill switch __F10_DISPSERIES_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_DISPSERIES_OFF && (day.records || []).some((o) => o === 262 || o === 336) && !['Sat', 'Sun'].includes(day.weekday)) {
      try {
        let ord = displacedRecord((dd) => engineResolveDay(rb, t + dd * core.DAY), [1, 31, 32, 116, 262, 336, 358]);
        // J2 readings audit: on a MONDAY the previous ordinary day is the Sunday record (not consecutive), so the series Monday is the record just before Tuesday's (Sep 8 2031 -> 'first day of the Fast of the Holy Cross', Nov 21 -> 'first day of Advent'); checked against Andy/Vemkar. Kill switch __J2_MONDISP_OFF.
        if (ord == null && day.weekday === 'Mon' && !globalThis.__J2_MONDISP_OFF) { const nx = engineResolveDay(rb, t + core.DAY); const x = nx && (nx.records || []).find((q) => ![1, 31, 32, 116, 262, 336, 358].includes(q)); if (x != null) ord = x - 1; }
        if (ord != null && !(day.records || []).includes(ord)) for (const r0 of recReadings({ H1: rb.H1 }, [ord])) {
          const v = readingView(repairReading(chapterVerses, bookEn(r0.book), repairBook(chapterVerses, r0)), 'displaced');
          // J2 readings audit: the displaced series is NOT read at the Divine Liturgy of the feast: the printed Ճշ. lists of 2015/2016/2020/2022/2026 (Sep 8) and 2013/2016/2019/2022 (Nov 21) print the feast set only, while Vemkar and Andy list the series beside it. Class other (the spec of this rule), kill switch __J2_DISPCLASS_OFF.
          if (!globalThis.__J2_DISPCLASS_OFF) v.service = { class: 'other', label: 'Displaced reading (not read at the Divine Liturgy on this date)', level: 'printed_directories', confident: true, share: null, basis: 'printed Ճշ. lists of the yearly directories print the feast set only on every weekday Sep 8 / Nov 21 observed (9 days); Vemkar and Andy list the displaced series beside it' };
          v.record = ord; v.flags = [...new Set([...(v.flags || []), 'displaced_weekday_series'])]; v.displaced = { record: ord, rule: 'R-FEAST-DISPLACED-SERIES', basis: 'the weekday record the fixed feast displaces; Vemkar and the reconciled feed read it too (Hador 1 silent)' };
          if (!readings.some((x) => x.verbatimArmenian === v.verbatimArmenian && x.record === ord)) readings.push(v);
        }
      } catch (e) { /* never break a day */ }
    }
    // round 24, R-SUNDAY-BETWEEN-FEASTS (L1 readings3 RD3-14, readings4 R4-381: 381 forms the Wednesday/Friday/Sunday Hebrews run 5:11-6:8, 6:9-7:10, 7:11-25): when record 381 «Կիրակի ի մէջ աւագ տօնից պատահեալ» is on the day,
    // the series Sunday record 372 (Fifth Sunday of Advent) is displaced to the secondary readings. Medium-strong (the page does not say «instead of» literally). Kill switch __F10_SUNBETWEEN_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_SUNBETWEEN_OFF && (day.records || []).includes(381) && (day.records || []).includes(372)) {
      for (let i = readings.length - 1; i >= 0; i--) if (readings[i].record === 372) { const v = readings.splice(i, 1)[0]; v.flags = [...new Set([...(v.flags || []), 'displaced_by_record_381'])]; secondaryReadings.unshift(v); }
    }
    // round 24, L1 readings4 (scan-verified): (1) Hador 1 record 175, evening procession Gospel Matthew 24:27-36 is class other (rubric «երեկոյեան թափօրի»), not Jashoo; (2) R-FEB13-PRESENTATION-EVE: record 31 says «Ի փետրուարի 13 աւուր յերեկոյին» and lists
    // Leviticus 12:6-8 ... Luke 2:22-40: on Feb 13 the list is appended with class other (Vespers of the feast). Kill switch __F10_EVELIST_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_EVELIST_OFF) {
      for (const v of readings) if (v.record === 175 && v.citationKey === 'Matthew 24:27-36') { v.service = { class: 'other', label: 'Evening procession (rubric «երեկոյեան թափօրի»)', level: 'hador-rubric', confident: true, share: null, basis: 'Hador 1 record 175: «Աւետարան (երեկոյեան թափօրի)»; scan-verified (L1 readings4)' }; v.flags = [...new Set([...(v.flags || []), 'class_other_evening_procession'])]; }
      if (String(day.date).slice(5) === '02-13') try {
        for (const r0 of recReadings({ H1: rb.H1 }, [31])) {
          const v = readingView(repairReading(chapterVerses, bookEn(r0.book), repairBook(chapterVerses, r0)), 'eve');
          v.record = 31; v.service = { class: 'other', label: 'Vespers of the Presentation (eve, Feb 13)', level: 'hador-rubric', confident: true, share: null, basis: 'Hador 1 record 31 «Ի փետրուարի 13 աւուր յերեկոյին»; scan-verified (L1 readings4)' };
          v.flags = [...new Set([...(v.flags || []), 'eve_list_feb13'])]; readings.push(v);
        }
      } catch (e) { /* never break a day */ }
    }
    // Readings the lectionary tables appoint under this Hador 1 record signature but the Hador 1 parse does not carry (record-level, year independent):
    // see pipeline/s125_record_supplements.py. Added only when no reading of the same book already overlaps the passage.
    const noSupp = typeof process !== 'undefined' && process.env && process.env.CALGEN_NO_SUPPLEMENTS === '1';
    const sig = [...new Set([...(day.records || []), ...(day.overlays || [])])].sort((a, b) => a - b).join('+');
    for (const sp of (!noSupp && recordSupp.table && recordSupp.table[sig]) || []) {
      const bk = bookByNormalizedName(sp.book); if (!bk) continue;
      const have = readings.some((v) => v.passage && passageOverlap({ book: bookKeyEn({ en: v.passage.book || '' }), ch1: v.passage.ch1, v1: v.passage.v1, ch2: v.passage.ch2, v2: v.passage.v2 }, sp));
      if (have) continue;
      const pr = { verbatim: '', book: bk.en, book_hy: bk.hy, book_id: bk.id, kind: bk.cat, category: bk.cat, ch1: sp.ch1, v1: sp.v1, ch2: sp.ch2, v2: sp.v2, segments: [], status: 'complete', flags: [sp.basis === 'source_attested' ? 'source_attested_supplement' : 'lectionary_table_supplement'], qualifiers: [] };
      const v = readingView(pr, 'day');
      v.service = sp.class === 'jashoo' ? { class: 'jashoo', label: 'Divine Liturgy (Synaxis)', level: 'record-supplement', confident: sp.freq >= 0.8, share: sp.freq, basis: `appointed with this Hador 1 record in ${sp.days_with} of ${sp.days_total} days of the 2001-2040 lectionary tables (not printed in Hador 1)` }
        : { class: sp.class === 'other' ? 'other' : 'unknown', label: sp.label || 'service not determined', level: 'record-supplement', confident: sp.freq >= 0.8, share: sp.freq, basis: `appointed with this Hador 1 record in ${sp.days_with} of ${sp.days_total} days of the 2001-2040 lectionary tables (not printed in Hador 1)` };
      v.supplement = { source: 'lectionary tables 2001-2040', freq: sp.freq, daysWith: sp.days_with, daysTotal: sp.days_total, basis: sp.basis || 'learned_from_reconciled', evidence: sp.evidence || null };
      readings.push(v);
    }
    // Owner ruling (project-final-readings-decisions; Liturgical Text/holy_week_readings.pdf): the Divine Liturgy of Holy Saturday is 1 Corinthians 15:1-11 and
    // Matthew 28:1-20. Hador 1 prints only the Epistle for this Liturgy; the Gospel is added when the day has none of it.
    if (day.easterOffset === -1) for (const rr of [{ book: 'Matthew', ch1: 28, v1: 1, ch2: 28, v2: 20 }]) {
      const bk = bookByNormalizedName(rr.book); if (!bk) continue;
      const rulingService = { class: 'jashoo', label: 'Divine Liturgy (Synaxis)', level: 'owner-ruling', confident: true, share: 1, basis: 'owner ruling: Divine Liturgy of Holy Saturday = 1 Corinthians 15:1-11 + Matthew 28:1-20' };
      const have = readings.find((v) => v.passage && passageOverlap({ book: bookKeyEn({ en: v.passage.book || '' }), ch1: v.passage.ch1, v1: v.passage.v1, ch2: v.passage.ch2, v2: v.passage.v2 }, rr));
      if (have) { if (!have.service || have.service.class !== 'jashoo') { have.service = rulingService; have.flags = [...new Set([...(have.flags || []), 'owner_ruling_holy_saturday'])]; } continue; }   // printed as a Vigil reading: it is also the Liturgy Gospel
      const pr = { verbatim: '', book: bk.en, book_hy: bk.hy, book_id: bk.id, kind: bk.cat, category: bk.cat, ch1: rr.ch1, v1: rr.v1, ch2: rr.ch2, v2: rr.v2, segments: [], status: 'complete', flags: ['owner_ruling_holy_saturday'], qualifiers: [] };
      const v = readingView(pr, 'day');
      v.service = rulingService;
      readings.push(v);
    }
    // Full-verse chants (W9 layer) and their place before the reading they introduce (psalm > 1st reading > mesedi > 2nd reading > alleluia > gospel)
    const layout = interleave({ readings, chants }, chantsLayer);
    for (const g of layout.groups) for (const it of g.items) {
      if (it.type !== 'chant' || !it.chant) continue;
      const c = it.chant, lay = it.layerKey && chantsLayer.chants[it.layerKey];
      const segs = (lay && lay.segments) || [];
      // round 3 (leak fix): rubric words / headings / hymn lines flagged `rubric` in the layer (pipeline/s121 + s174) are never the chant; otherwise the older first-matched / first-ambiguous rule
      const seg = segs.find((x) => x.status === 'matched' && !x.rubric) || segs.find((x) => x.status === 'ambiguous' && !x.rubric) || null;
      Object.assign(c, {
        precedes_reading: it.precedes_reading_index, precedes_reading_key: it.precedes_reading, service_order: it.service_order, group: g.id, opening: it.opening || null, order_basis: it.order_basis, order_rule: it.order_rule,
        layerKey: it.layerKey || null, segments: segs, chosen: seg, also: ((lay && lay.also_segment_indexes) || []).map((i) => segs[i]).filter((x) => x && x.armenian_ref && !x.rubric),
        armenian_full: seg ? seg.armenian_full : null, english_full: seg ? seg.english_full : null, english_source: seg ? seg.english_source : null,
        refs: seg ? [seg.armenian_ref, seg.english_ref_kjv && 'English numbering: ' + seg.english_ref_kjv].filter(Boolean) : [],
        review_status: it.review_status === 'needs_review' || (seg && seg.review_status === 'needs_review') || (seg && seg.status === 'ambiguous') ? 'needs_review' : (seg ? 'auto_accepted' : 'no_full_verse'),
      });
    }
    const hymnsRaw = [];
    for (const o of [...day.records, ...day.overlays]) { const rec = rb.H1.get(o); for (const h of (rec && rec.hymns) || []) hymnsRaw.push({ source: `hador1 #${o}`, type: h.canon_type, incipit: h.incipit, mode: h.mode_verbatim }); }
    for (const row of day.hador2Rows) for (const h of row.hymns || []) hymnsRaw.push(typeof h === 'string' ? { source: `hador2 ${row.id}`, type: '', incipit: h, mode: '' } : { source: `hador2 ${row.id}`, type: h.type, incipit: h.incipit, mode: h.mode });
    day.penitCue = penCueOf(day); const ptrT = ptrTableFor(p.y), ptr = ptrTable && !globalThis.__F10_OFF ? (mrtPointer(day.date, p.y) || pointerHarts(day, ptrT, ptrDays(p.y), { prevCount: ptrDays(p.y - 1).length, janDays: janDaysOf(p.y) }) || fridayHarts(day, ptrT, core.iso(core.easter(p.y)), core.iso(core.easter(p.y - 1)))) : null;   // applied to the Harts part AFTER the canon is assembled, so it cannot change which canon the day's other parts come from
    const canons = [];
    for (const o of [...day.records, ...day.overlays]) {
      const rec = rb.H1.get(o);
      for (const c of (rec && recCanons.records[rec.id]) || []) canons.push({ recordOrdinal: o, canonTitle: c.canon_title, confidence: c.confidence, reviewStatus: c.review_status, method: c.method, sectionIds: c.sections, sections: c.sections.map((id) => sectionById.get(id)).filter(Boolean).map((s) => ({ id: s.id, title: s.title, pages: s.pages })), mapped: c.mapped });
    }
        const nameList = [...day.records, ...day.overlays].map((o) => (rb.H1.get(o) || {}).name_armenian).concat(day.hador2Rows.map((r) => r.text), (day.commemorations || []).map((c) => c.armenian)).filter(Boolean);
    // F10 round 8: the Sunday Harts / Hampartsi that Hador 2 names for a PLAIN Sunday are Resurrection hymns: their opening is looked for among the Resurrection sections, not in the canon of the feast the Sunday is counted from
    const plainSunday = !globalThis.__F10_OFF && !globalThis.__F10_SUNRES_OFF && day.weekday === 'Sun' && (day.commemorations || [])[0] && day.commemorations[0].kind === 'sunday';
    const isSunH2 = (h) => plainSunday && /^hador2/.test(h.source || '') && partsOfType(h.type).some((x) => x === 'harts' || x === 'hampartsi');
    const hr = hymnResolver.resolve(hymnsRaw.filter((h) => !isSunH2(h)), { names: nameList, categoryStems: categoriesOfNames(nameList) });
    { const sunRaw = hymnsRaw.filter(isSunH2); if (sunRaw.length) {
      const hrS = hymnResolver.resolve(sunRaw, { names: ['Յարութեան'], categoryStems: [] }), hrD = hymnResolver.resolve(sunRaw, { names: nameList, categoryStems: categoriesOfNames(nameList) });
      hrS.hymns.forEach((h, i) => hr.hymns.push(['linked_exact', 'linked_section'].includes(h.status) ? h : hrD.hymns[i]));   // the Resurrection reading only where it finds the opening; otherwise the ordinary one
    } }
    // F10 round 7: a saint who has a canon of his own in the Sharagnots is matched to it BY NAME (the rare stems of the commemoration's name found in the canon's title: engine/hymns.mjs titleScores,
    // the catalog's titles); when exactly one canon matches strongly, the learned table must not override what that canon prints; weak or tied matches are not applied (review queue)
    const strongNames = globalThis.__F10_OFF ? [] : (hr0 => hr0.secStats.filter((x) => x.title >= 1.0 && ['full_canon', 'partial'].includes(((refinedCanons.canons || {})[x.section] || {}).kind)))(hr);
    const nameMatch = strongNames.length === 1 ? { status: globalThis.__F10_OWN_ON ? 'applied' : 'found (diagnostic: not used to override the table, see F10_REPORT round 7)', section: strongNames[0].section, score: +strongNames[0].title.toFixed(2), method: "rare stems of the commemoration's name found in the canon's title", confidence: strongNames[0].title >= 1.5 ? 0.9 : 0.75 }
      : strongNames.length > 1 ? { status: 'ambiguous', sections: strongNames.map((x) => x.section), method: 'several canons match the name equally: not applied', confidence: 0.4 }
      : (hr.secStats.some((x) => x.title >= 0.3 && x.title < 1.0) ? { status: 'weak', sections: hr.secStats.filter((x) => x.title >= 0.3 && x.title < 1.0).map((x) => x.section), method: 'one rare stem only: not applied', confidence: 0.3 } : null);
    const ruleRaw = globalThis.__F10_OWN_ON && nameMatch && nameMatch.status === 'applied' ? { add: [], first: [] } : ordinaryHymns(day, hymnsRaw, ordinaryTable, regimeTable);   // F10: resolved apart so they never change which canon is chosen for the day
    let sundayRaw = null;
    day.prevN = Math.round((core.utc(p.y, p.m, p.d) - core.easter(p.y - 1)) / (7 * 864e5));
    { const sh = sundayHampartsi(day, hymnsRaw, sundaySeries, (dd, wb = 8) => { const dy = engineResolveDay(rb, core.utc(p.y, p.m, p.d) - (globalThis.__F10_PREVTURN_BUG ? 56 : wb * 7 * 864e5)); const c0 = (dy.commemorations || [])[0]; return !!c0 && c0.kind === 'sunday'; }); if (sh) sundayRaw = sh; }   // F10 round 8
    if (sundayRaw) {   // the Sunday series hymns are looked for among the Resurrection sections, the ordinary reading only if that finds nothing
      const hS = hymnResolver.resolve(sundayRaw.map(({ rule, ...x }) => x), { names: ['Յարութեան'], categoryStems: [] }), hD = hymnResolver.resolve(sundayRaw.map(({ rule, ...x }) => x), { names: nameList, categoryStems: categoriesOfNames(nameList) });
      const picked = hS.hymns.map((h, i) => (['linked_exact', 'linked_section'].includes(h.status) ? h : hD.hymns[i]));
      // pass 4, January-Sundays gate: a series opening that is ambiguous in the catalog (several copies of «Զյարութիւն աստուածորդւոյն») takes the copy in the day's mode. Kill switch __F10_SUNAMB_OFF.
      if (!globalThis.__F10_SUNAMB_OFF) picked.forEach((h) => { if (!h.resolved && h.status === 'ambiguous') { const dmz = String(day.mode && day.mode.armenian || ''); const c = (h.candidates || []).filter((x) => String(x.mode || '') === dmz).sort((a, b) => (b.page || 0) - (a.page || 0)); if (c.length >= 1)   /* the Sunday-series blocks are at the end of the book (pp. 481+): the later page wins */ { h.resolved = { ...c[0], basis: 'series opening ambiguous in the catalog: the copy in the day mode ' + dmz, confidence: 0.6 }; h.status = 'linked_section'; } } });
      picked.forEach((h, i) => { h.ruleLayer = true; h.basis = `rule ${sundayRaw[i].rule.id}: ${sundayRaw[i].rule.basis} (${sundayRaw[i].rule.support} of ${sundayRaw[i].rule.of} Hador 2 rows)`; if (h.resolved) h.resolved.basis = h.basis; });
      hr.hymns.unshift(...picked.filter((h) => h.resolved));
      if (globalThis.__F10_SUNTYPEONLY_ON) { const TO = ['', 'յարութեան', 'յարութիւն', 'յարւթեան', 'յարւթիւն', 'քրիստոսյարեաւցվերջն', 'քրիստոսյարեաւցվերջին']; for (let i = hr.hymns.length - 1; i >= 0; i--) { const h = hr.hymns[i]; if (!h.ruleLayer && /^hador/.test(h.source || '') && partsOfType(h.type).includes('hampartsi') && TO.includes(armKey(h.incipit || ''))) hr.hymns.splice(i, 1); } }   // round 24 R1: a type-only Hador Hampartsi must not outrank the Sunday series
    }
    applyOverrides(hr.hymns, hymnOverrides.overrides, hymnResolver); samePage(hr.hymns);
    if (ruleRaw.add.length || ruleRaw.first.length) {   // F10: a rule hymn is a known hymn of the book (hymn id from the table), shown as resolved by rule
      const mk = (e) => { const h0 = e.hymnId && hymnResolver.hymnById.get(e.hymnId); if (!h0) return null; const v = hymnResolver.view(h0); const basis = e.rule.pointer ? `rule ${e.rule.id}: ${e.rule.basis}` : `rule ${e.rule.id}: printed in ${e.rule.support} of ${e.rule.of} comparable days of the printed directories (${e.rule.keys.join(', ') || 'any day of this class'})`; return { source: e.source, sources: [e.source], type: e.type, incipit: e.incipit, mode: e.mode, status: e.alts.length ? 'linked_section' : 'linked_exact', resolved: { ...v, basis, confidence: e.alts.length ? 0.7 : 0.85 }, candidates: e.alts.map((id) => hymnResolver.hymnById.get(id)).filter(Boolean).map((x) => hymnResolver.view(x)), basis, confidence: e.alts.length ? 0.7 : 0.85, ruleLayer: true }; };
      const viaOpening = [];   // a hymn the book prints under another opening than the directories: resolved by the opening, as the Tonatsoyts' own ones
      const mkOr = (e, front) => { const h = mk(e); if (h) return front ? hr.hymns.unshift(h) : hr.hymns.push(h); viaOpening.push([e, front]); };
      ruleRaw.first.slice().reverse().forEach((e) => mkOr(e, true)); ruleRaw.add.forEach((e) => mkOr(e, false));
      if (viaOpening.length) { const hr3 = hymnResolver.resolve(viaOpening.map(([e]) => ({ source: e.source, type: e.type, incipit: e.incipit, mode: e.mode })), { names: nameList, categoryStems: categoriesOfNames(nameList) }); hr3.hymns.forEach((h, i) => { h.ruleLayer = true; if (viaOpening[i][1]) hr.hymns.unshift(h); else hr.hymns.push(h); }); }
    }
    // the day's whole canon first (it picks the generic canon by category, mode, weekday and season), then the named hymns the first pass could not place are tied to its parts
    const canonObj = assembleCanon(refinedCanons, hr, { recPenit: [...day.records, ...day.overlays].some((o) => armKey((rb.H1.get(o) || {}).rubrics_verbatim || '').includes(armKey('ապաշխարութեան'))), weekday: day.weekday, modeArmenian: day.mode && day.mode.armenian, easterOffset: day.easterOffset, fastStatus: day.fast && day.fast.status, orhSeries: orhSeries.series, commKinds: (day.commemorations || []).map((c) => c.kind), orhRegime: globalThis.__F10_OFF || globalThis.__F10_ORH_OFF ? null : regimeClass(featuresOf(day, hymnsRaw), 'orhnutyun'), octaveCanon: octaveCanon((day.commemorations || [])[0], refinedCanons.canons || {}) });
    if (plainSunday) {   // F10 round 8: Hador 1's generic «Հարց Յարութեան» (no opening) is satisfied when Hador 2 names the Sunday's Harts: it is tied to that hymn instead of staying unlinked
      for (const h of hr.hymns) if (!h.resolved && h.status === 'unlinked' && /յարութեան/.test(String(h.incipit || '').toLowerCase().replace(/\s+/g, '')) && partsOfType(h.type).includes('harts')) {
        const o = hr.hymns.find((x) => x !== h && x.resolved && partsOfType(x.type).includes('harts') && ['linked_exact', 'linked_section'].includes(x.status)); if (!o) continue;
        h.status = 'linked_section'; h.resolved = { ...o.resolved, basis: `the Resurrection Harts the rubric names without an opening is the one Hador 2 names for this Sunday («${o.incipit}»)` }; h.basis = h.resolved.basis; h.confidence = 0.6;
      }
    }
    const genericLinks = linkGeneric(hr, canonObj, { modeArmenian: day.mode && day.mode.armenian, names: nameList, weekday: day.weekday }, hymnResolver);
    canonObj.nameMatch = nameMatch || null;   // F10 round 7: method, confidence and evidence of the match of the day's saint to a canon of his own
    primaryCanon(hr.hymns, canonObj);   // F6: the day's feast canon holds exactly one candidate
    // F10 round 9 (Hador 1, record 50 «Պահոց կիւրակէից կարգն այս է»): on the Sundays of Lent the Jashoo sharagan is the FIRST hymn of that Sunday's Orhnutyun and the evening Hampartsi the LAST one
    //   «Ի պահոցս կիւրակէս՝ Ճաշու շարական զՕրհնութեան առաջինն ասա, իսկ զյետինն՝ յերեկոյին Համբարձի». kill switch __F10_LENTSUN_OFF
    if (!globalThis.__F10_OFF && !globalThis.__F10_LENTSUN_OFF && day.weekday === 'Sun' && day.easterOffset != null && day.easterOffset >= -42 && day.easterOffset <= (globalThis.__F10_R4_OFF ? -7 : -14)) {   // pass 4 R4: Palm Sunday (-7) is not a Sunday of the fast: its Hampartsi «Որ յանէից» is the fix; kill switch __F10_R4_OFF
      const oh = canonObj.parts.find((x) => x.part === 'orhnutyun'), pj = canonObj.parts.findIndex((x) => x.part === 'jashoo'), ph2 = canonObj.parts.findIndex((x) => x.part === 'hampartsi');
      if (oh && oh.hymns.length >= 2 && ['canon', 'canon_via_rubric'].includes(oh.source)) {
        const mkEntry = (old, h, which) => ({ ...old, status: 'present', source: 'rule', complete: true, needsReview: true, note: `Hador 1 record 50: on the Sundays of Lent the Jashoo is the first hymn of the Orhnutyun and the Hampartsi the last (${which}).`, hymns: [{ ...h, basis: `rule R-LENT-SUNDAY (Hador 1 record 50): the ${which} hymn of this Sunday's Orhnutyun`, confidence: 0.85, namedByRubric: true }], from: oh.from });
        if (pj >= 0) canonObj.parts[pj] = mkEntry(canonObj.parts[pj], oh.hymns[0], 'first');
        if (ph2 >= 0) canonObj.parts[ph2] = mkEntry(canonObj.parts[ph2], oh.hymns[oh.hymns.length - 1], 'last');
      }
    }
    // F10 round 3: the Harts is the item the Tonatsoyts (Hador 1 or Hador 2 row) NAMES when it names one that is found; otherwise the running pointer / Great Lent table names it
    const namedOk = (h) => !h.ruleLayer && h.resolved && partsOfType(h.type).includes('harts') && ['linked_exact', 'linked_section'].includes(h.status);
    // round 18: Volume II governs Volume I (record 392 Ա «Երկրորդ հատորը կանոն եւ կառավարիչ է առաջնոյն»): a Harts a Taregir row names outranks the generic cue of Hador 1 (kill switch __F10_H2FIRST_OFF)
    const namedHarts = globalThis.__F10_OFF || globalThis.__F10_NAMED_OFF ? null : ((!globalThis.__F10_H2FIRST_OFF && hr.hymns.find((h) => namedOk(h) && String(h.source).startsWith('hador2'))) || hr.hymns.find(namedOk));
    canonObj.h2Harts = !!(namedHarts && String(namedHarts.source).startsWith('hador2'));
    const hp = namedHarts && !(ptr && !globalThis.__F10_NAMED_FIRST && !(canonObj.h2Harts && namedHarts.status === 'linked_exact' && !globalThis.__F10_H2OVERPTR_OFF)) ? { hymnId: namedHarts.resolved.hymnId, id: 'R-NAMED-HARTS', why: `the Tonatsoyts (${namedHarts.source}) names this Harts`, support: namedHarts.status, named: true } : ptr;
    if (hp && hymnResolver.hymnById.get(hp.hymnId)) {   // F10 round 2/3
      const v = hymnResolver.view(hymnResolver.hymnById.get(hp.hymnId)); const basis = hp.named ? `rule ${hp.id}: ${hp.why} (${hp.support})` : `rule ${hp.id}: ${hp.why} (${hp.support})`;
      const ph = { source: `rule ${hp.id}`, sources: [`rule ${hp.id}`], type: 'Հարց', incipit: v.incipit, mode: v.mode || '', status: 'linked_exact', resolved: { ...v, basis, confidence: 0.8 }, candidates: [], basis, confidence: 0.8, ruleLayer: true };
      const c2 = assembleCanon(refinedCanons, { ...hr, hymns: [ph, ...hr.hymns] }, { weekday: day.weekday, modeArmenian: day.mode && day.mode.armenian, easterOffset: day.easterOffset, fastStatus: day.fast && day.fast.status, orhSeries: orhSeries.series, commKinds: (day.commemorations || []).map((c) => c.kind), orhRegime: globalThis.__F10_OFF || globalThis.__F10_ORH_OFF ? null : regimeClass(featuresOf(day, hymnsRaw), 'orhnutyun'), octaveCanon: octaveCanon((day.commemorations || [])[0], refinedCanons.canons || {}) });
      const e2 = c2.parts.find((x) => x.part === 'harts'), ix = canonObj.parts.findIndex((x) => x.part === 'harts');
      if (e2 && ix >= 0) {
        // the named Harts item = its head hymn and the Gordzk that follow it, up to the next Harts head of the section (printed category «հրց»)
        const at = e2.hymns.findIndex((x) => x.hymnId === hp.hymnId);
        if (at < 0 && !globalThis.__F10_HPFIX_OFF) {   // round 16: the rule's Harts is not among the hymns the canon assembly kept (mode filter): build it from its own canon place instead of showing another hymn under the rule's basis
          const cid0 = canonOf(hp.hymnId), cl0 = cid0 && refinedCanons.canons[cid0].hymns, k0 = cl0 ? cl0.findIndex((x) => x.id === hp.hymnId) : -1;
          if (k0 >= 0) { const h = cl0[k0]; e2.hymns = [{ hymnId: h.id, canonId: cid0, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.8 }]; e2.from = [{ canonId: cid0, title: refinedCanons.canons[cid0].title, startPage: (refinedCanons.canons[cid0].pages || [])[0] || null }]; }
        }
        if (at >= 0) { let end = at + 1; while (end < e2.hymns.length && !/^հրց/i.test(String(e2.hymns[end].printedCategory || '').replace(/\s+/g, ''))) end++; e2.hymns = e2.hymns.slice(at, end); }
        if (e2.hymns[0]) { e2.hymns[0].basis = basis; e2.hymns[0].confidence = 0.8; e2.hymns[0].namedByRubric = true; } e2.source = hp.named ? 'rubric' : 'rule'; e2.note = hp.why; e2.needsReview = true; canonObj.parts[ix] = e2;
      }
    }
    // F10 round 12, R-SITUATION-CONSENSUS (learned from the printed directories, tools/f18_situation.py): for a situation (Easter offset -70..56; the label of a Sunday or numbered day; fixed date + label)
    //   in which at least 3 directory years print the SAME hymn of a part and none prints another, that hymn is the part's first hymn (the rest of the hymn's own run in its canon follows).
    //   Held-out (leave-one-year-out and splits A/B/C): net +153 Orhnutyun, +80 Hampartsi, +34 Harts, +29 Jashoo tags. A Jashoo, Hampartsi or Mankunk the Tonatsoyts names is never replaced.
    //   Kill switches: __F10_SITSET_OFF (all), __F10_SITSET_<PART>_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_SITSET_OFF && sitSets && sitSets.rules) {
      const eo = day.easterOffset, c0 = (day.commemorations || [])[0], nm = c0 ? armKey(c0.armenian || '').slice(0, 34) : '';
      const key = eo != null && eo >= -70 && eo <= 56 ? 'eo:' + eo : (c0 && ['sunday', 'numbered_day'].includes(c0.kind) ? 'lb:' + nm : 'fx:' + String(day.date).slice(5) + '|' + nm);
      const replaced = {};
      // round 13: the Harts of a Sunday in the winter run (Oct 30 .. Dec 28) is keyed by its distance from the Sunday of Dec 22-28 and the length of the run
      let wnKey = null;
      if (day.weekday === 'Sun' && !globalThis.__F10_WINTERSUN_OFF) { const y = p.y, sd = new Date(Date.UTC(y, 9, 30)); while (sd.getUTCDay() !== 0) sd.setUTCDate(sd.getUTCDate() + 1); const ed = new Date(Date.UTC(y, 11, 22)); while (ed.getUTCDay() !== 0) ed.setUTCDate(ed.getUTCDate() + 1); const dd = new Date(Date.UTC(y, p.m - 1, p.d)); if (dd >= sd && dd <= ed) wnKey = 'wn:' + Math.round((ed - dd) / 6048e5) + ':' + (Math.round((ed - sd) / 6048e5) + 1); }
      for (const part of ['orhnutyun', 'harts', 'jashoo', 'hampartsi', 'mankunk']) {
        if (part === 'harts' && canonObj.h2Harts && !globalThis.__F10_H2PROT_OFF) continue;
        // round 23 (L1 sweep harts1): the pointer outranks the learned label-keyed table in the windows where the label falls on different pointer positions every year (penitence pointer, Easter offset 100..240) and where the 1-8 October martyrs days carry the Sahak/Sargis Harts of rec 179 (martyrs pointer, offset 165..200). Windows fitted on the 8 directory years. Kill switch __F10_PTRWIN_OFF.
        if (part === 'harts' && ptr && !globalThis.__F10_PTRWIN_OFF && day.easterOffset != null && ((/R-PENIT-POINTER|R-PENIT-JAN/.test(ptr.id || '') && day.easterOffset >= 100 && day.easterOffset <= 240) || (ptr.id === 'R-MRT-POINTER' && !globalThis.__F10_MRTWIN_OFF && day.easterOffset >= 165 && day.easterOffset <= 200))) continue;
        if (part === 'harts' && ptr && ptr.id === 'R-MRT-POINTER' && !globalThis.__F10_MRTE4_OFF) continue;
        if (part === 'harts' && ptr && ptr.id === 'R-FRIDAY-HNK-CYCLE' && !globalThis.__F10_FRIE5_OFF && !globalThis.__F10_FRIE5C_OFF && (p.y >= 2026 || (!globalThis.__F10_PYFRI_OFF && p.y < 2026))) continue;   // E5 + the Friday-swap decision: for the years of the 2026 edition (newest directory; book order ԲԿ then ԴԿ; 31 of 31 Fridays; Hador 1 rec 178 «վերջ ձայն» = ԴԿ last) the Friday cycle without the older editions' ԲԿ/ԴԿ swap outranks the learned table; the older years keep the learned (swapped) print. Kill switches __F10_FRIE5_OFF / __F10_FRIE5C_OFF   // round 23, E4 (L1 sweep harts2): the learned table (label-prefix keys collide: Sahak/Hovsep vs Sahak/Hamazasp) never replaces a Harts the martyrs pointer produced. Kill switch __F10_MRTE4_OFF   // round 18: a Harts the Taregir (Hador 2) names is not replaced by a learned rule (Volume II governs); kill switch __F10_H2PROT_OFF
        if (globalThis['__F10_SITSET_' + part.toUpperCase() + '_OFF']) continue;
        // round 14b: secondary keys for the days the primary key does not cover: 'ex:<Easter offset>' outside the window (movable cycles keep their offset), then 'wk:<weekday>|<label>' (same weekday and feast name)
        const RS = sitSets.rules[part] || {}, tiersOn = !globalThis.__F10_SITTIER_OFF;
        let fnKey = null;   // round 14c: weekday + label of the Sunday that ends the week (Jashoo and Hampartsi only: the tables hold fn: keys for those parts)
        if (tiersOn && (part === 'jashoo' || part === 'hampartsi') && Object.keys(RS).length) { const k7 = (7 - ((new Date(Date.UTC(p.y, p.m - 1, p.d))).getUTCDay())) % 7, ns = k7 === 0 ? c0 : ((engineResolveDay(rb, core.utc(p.y, p.m, p.d) + k7 * 864e5).commemorations || [])[0]); fnKey = ns ? 'fn:' + day.weekday + '|' + armKey(ns.armenian || '').slice(0, 24) : null; }
        const rule = (part === 'harts' && wnKey && RS[wnKey]) || RS[key] || (tiersOn && ((eo != null && !(eo >= -70 && eo <= 56) && RS['ex:' + eo]) || RS['wk:' + day.weekday + '|' + nm.slice(0, 20)] || (fnKey && RS[fnKey])));
        let rule2 = rule;
        if (!rule2 && part === 'harts' && tiersOn && !globalThis.__F10_SITMAJ_OFF) rule2 = RS['mj:' + key] || (eo != null && !(eo >= -70 && eo <= 56) && RS['mj:ex:' + eo]) || RS['mj:wk:' + day.weekday + '|' + nm.slice(0, 20)];   // round 14d: majority hymn (>= 3 years, > half) where no consensus exists, Harts only
        if (rule2 && rule2.y2026 && p.y >= 2026 && !globalThis.__F10_ED2026_OFF) rule2 = { ...rule2, hymnId: rule2.y2026, support: 1, of: 1, ed: true };   // round 16: for years from 2026 the 2026 edition's print outranks the older years' majority
        if (globalThis.__F10_NOMJ26 && p.y >= 2026 && rule2 && !rule) rule2 = null;
        if (!rule2) continue;
        // round 23, R-REPOSE-CANON (L1 sweep orhnutyun_series): when the Hador cue names the Harts as «Հանգստեան» (repose) the same-opening duplicate is the one of the repose canon (pp. 488-498), not the feast-season canon's (Presentation p50). Kill switch __F10_REPOSE_OFF.
        if (!globalThis.__F10_REPOSE_OFF && part === 'harts' && hymnsRaw.some((h) => !/^rule /.test(h.source || '') && partsOfType(h.type).includes('harts') && armKey((h.incipit || '') + ' ' + (h.type || '')).includes(armKey('հանգստեան')))) {
          const h1 = hymnResolver.hymnById.get(rule2.hymnId), rc = refinedCanons.canons['SCa1922f9df3'];
          if (h1 && rc && canonOf(rule2.hymnId) !== 'SCa1922f9df3') { const k1 = armKey(h1.incipit).slice(0, 10), f = (rc.hymns || []).find((x) => x.part === 'harts' && armKey(x.incipit).slice(0, 10) === k1 && normMode(x.mode) === normMode(h1.mode)); if (f) rule2 = { ...rule2, hymnId: f.id }; }
        }
        const ix = canonObj.parts.findIndex((x) => x.part === part), e = canonObj.parts[ix], hy = hymnResolver.hymnById.get(rule2.hymnId);
        if (!e || !hy || e.status === 'not_applicable' || (e.hymns[0] && e.hymns[0].hymnId === rule2.hymnId)) continue;
        if (['jashoo', 'hampartsi', 'mankunk'].includes(part) && e.source === 'rubric' && !(!globalThis.__F10_R2EO7_OFF && part === 'hampartsi' && day.easterOffset === 7)) continue;   // round 24 pass 4, R2: Easter+7 (6 of 6 non-Vank prints) beats a Hampartsi derived only from the Orhnutyun canon
        const cid = canonOf(rule2.hymnId), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === rule2.hymnId) : -1;
        if (at < 0) continue;
        const run = [at]; for (let j = at + 1; j < cl.length && cl[j].part === cl[at].part && part === 'orhnutyun'; j++) run.push(j);
        const basis = `rule R-SITUATION-CONSENSUS (learned from the printed directories): ${rule2.ed ? 'the 2026 edition (newest Etchmiadzin directory, the book order and the site agree) prints this ' + part + ' for this situation' : 'in ' + rule2.support + ' of ' + rule2.of + ' directory years the same ' + part + ' is printed for this situation'} (${key.split(':')[0]})`;
        const hs = run.map((j, i) => { const h = cl[j]; return { hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis: i === 0 ? basis : basis + ' (continues the same run)', confidence: 0.9 }; });
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: hs, from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
        replaced[part] = true;
      }
      // Lenten Sundays (Hador 1 record 50): Jashoo = the first hymn of the Orhnutyun, Hampartsi = the last: follows the Orhnutyun when the consensus changed it
      if (replaced.orhnutyun && day.weekday === 'Sun' && eo != null && eo >= -42 && eo <= -7) {
        const oh = canonObj.parts.find((x) => x.part === 'orhnutyun');
        for (const [pn, h] of [['jashoo', oh.hymns[0]]]) {
          const j2 = canonObj.parts.findIndex((x) => x.part === pn), e2 = canonObj.parts[j2];
          if (e2 && !(e2.hymns[0] && /R-SITUATION/.test(e2.hymns[0].basis || ''))) canonObj.parts[j2] = { ...e2, status: 'present', source: 'rule', complete: true, needsReview: true, note: 'Hador 1 record 50 (follows the Orhnutyun)', hymns: [{ ...h, basis: 'rule R-LENT-SUNDAY (Hador 1 record 50): the ' + (pn === 'jashoo' ? 'first' : 'last') + " hymn of this Sunday's Orhnutyun", confidence: 0.85, namedByRubric: true }] };
        }
      }
    }
    // F10 round 13, R-WINTER-SUNDAY-MODE: the winter run of the Sunday series is anchored at both ends (tools/f19_winter.py, all 8 directory years agree): start = first Sunday on/after Oct 30 (ԴԿ Ա),
    //   end = the Sunday in Dec 22..28 (ԳԿ); the Sundays between take the modes ԴԿ, ԴԿ, ԱՁ, ԱԿ, ԲՁ, ԲԿ, ԳՁ, ԳԿ (8 Sundays) or the same with ԱՁ twice (9 Sundays). Where the Harts the engine gives has the
    //   opening of that Sunday's mode but another mode (the same opening is printed in two modes: «Որ եկիր», «Անսկիզբն Աստուած», «Անսկիզբն բանդ»), the one of the right mode replaces it. Kill switch __F10_WINTERSUN_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_WINTERSUN_OFF && day.weekday === 'Sun') {
      const y = p.y, md = String(day.date).slice(5);
      if (md >= '10-30' && md <= '12-28') {
        const sd = new Date(Date.UTC(y, 9, 30)); while (sd.getUTCDay() !== 0) sd.setUTCDate(sd.getUTCDate() + 1);
        const ed = new Date(Date.UTC(y, 11, 22)); while (ed.getUTCDay() !== 0) ed.setUTCDate(ed.getUTCDate() + 1);
        const dd = new Date(Date.UTC(y, p.m - 1, p.d)), n = Math.round((ed - sd) / 6048e5) + 1, k = Math.round((ed - dd) / 6048e5);
        const seq = n === 8 ? ['ԳԿ', 'ԳՁ', 'ԲԿ', 'ԲՁ', 'ԱԿ', 'ԱՁ', 'ԴԿ', 'ԴԿ'] : (n === 9 ? ['ԳԿ', 'ԳՁ', 'ԲԿ', 'ԲՁ', 'ԱԿ', 'ԱՁ', 'ԱՁ', 'ԴԿ', 'ԴԿ'] : null);
        const want = seq && dd >= sd && dd <= ed ? seq[k] : null;
        const ix = canonObj.parts.findIndex((x) => x.part === 'harts'), e = canonObj.parts[ix];
        if (want && e && e.hymns[0] && normMode(e.hymns[0].mode) !== want) {
          if (!harts9) { harts9 = new Map(); for (const [cid, c] of Object.entries(refinedCanons.canons || {})) c.hymns.forEach((h, j) => { if (h.part === 'harts') { const kk = armKey(h.incipit).slice(0, 9); if (!harts9.has(kk)) harts9.set(kk, []); harts9.get(kk).push({ cid, j }); } }); }
          const alt = (harts9.get(armKey(e.hymns[0].incipit).slice(0, 9)) || []).find((r) => normMode(refinedCanons.canons[r.cid].hymns[r.j].mode) === want);
          if (alt) {
            const c = refinedCanons.canons[alt.cid], h = c.hymns[alt.j], basis = `rule R-WINTER-SUNDAY-MODE: the winter run of the Sunday series has mode ${want} on this Sunday (${k} Sundays before the Sunday of Dec 22-28, run of ${n}); the same opening in the other mode was replaced`;
            canonObj.parts[ix] = { ...e, source: 'rule', needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: alt.cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.85 }], from: [{ canonId: alt.cid, title: c.title, startPage: (c.pages || [])[0] || null }] };
          }
        }
      }
    }
    // F10 round 23, ER-J1 (L1 sweep, jashoo): the Jashoo of a martyrs / soldiers / unclassified saints day (not Saturday, not Sunday, not Great Lent) that no Hador record names with an opening is the common-series hymn of the DAY's own mode (martyrs' common canon pp. 448-466; record 248 names only the cue «Մարտիրոսաց»). Exceptions the sweep found in the printed directories: the princes Sahak and Hovsep (Pentecost+67 Thursday) take «Հրաշափառ» p457; Ghunkianos and Cornelius take «Որ սիրողդ էք» p75. Opt-in switch __F10_ERJ1_ON (default off, see SER).
    if (!globalThis.__F10_OFF && !globalThis.__F10_ERJ1_OFF) {
      const c0 = (day.commemorations || [])[0], eo = day.easterOffset, ix = canonObj.parts.findIndex((x) => x.part === 'jashoo'), e = canonObj.parts[ix];
      if (e && e.status !== 'not_applicable' && c0 && ['saints_group', 'saint'].includes(c0.kind) && day.weekday !== 'Sat' && day.weekday !== 'Sun' && !(eo != null && eo >= -48 && eo <= 6)) {
        const cat = featuresOf(day, hymnsRaw).cat, namedJ = hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes('jashoo') && (h.status === 'linked_exact' || (!globalThis.__F10_JNAMED_OFF && h.status === 'linked_section' && (h.candidates || []).length <= 1)));
        const nk = armKey((day.commemorations || []).map((c) => c.armenian).join(' '));
        if (!namedJ && (['martyr', 'soldier', ''].includes(cat || '') || (!globalThis.__F10_ERJ2_OFF && nk.includes('սրբոցմակաբայեցւո')))) {   // pass 4, jashoo R2 (p2_jash_orh): the winter Maccabees group follows the martyrs series of the day mode; kill switch __F10_ERJ2_OFF
          const SER = { 'ԱՁ': 'SH28ca43522e', 'ԱԿ': 'SH7a2e2f9f46', 'ԲԿ': 'SH647d6dac89', ...(!globalThis.__F10_ERJ1_3MODES ? { 'ԲՁ': 'SH0b8c3e46dc', 'ԳՁ': 'SH962168767e', 'ԳԿ': 'SH3b1ac1eaf6', 'ԴՁ': 'SHe6d0e7c550', 'ԴԿ': 'SH8595571133' } : {}) };   // round 24: ԲԿ member decided by internal logic (no Hador statement; the 2026 print, 7 of the 8 years and the other parts of those days all print «Յիշեա զմեզ» p303, the martyrs' copy; the 2013 «Հրաշափառ» and the p456 Der Hergnits copy are alternatives); re-measured after the ԲԿ decision and ER-J2/J4/J5: all eight modes net +0.1 over the three-mode variant (Jashoo 95.8 -> 95.9); __F10_ERJ1_3MODES restricts to ԱՁ/ԱԿ/ԲԿ; the Sahak/Hovsep and Ghunkianos/Cornelius exceptions are off (no gain) unless __F10_ERJ1_EXC_ON; kill switch __F10_ERJ1_OFF   // OPT-IN (__F10_ERJ1_ON): with all modes held-out Jashoo 94.0 -> 94.6 but ALL of the gain is the ԲԿ member (Յիշեա զմեզ p303: +13 net), which is the owner's decision; without ԲԿ the series nets -3. Default OFF until the owner decides the ԲԿ member.   // measured leave-one-year-out per day mode: ԱՁ +2, ԱԿ +2 net; ԲՁ -3, ԳԿ -1, ԳՁ -1, ԴՁ -2 net (not applied); ԲԿ is the owner's decision (Յիշեա զմեզ p303 vs p456 vs 2013 Հրաշափառ): not applied
          const dm = String(day.mode && day.mode.armenian || '').replace(/[^Ա-Ֆա-և]/g, '').toUpperCase();
          for (const od of opsOf('series_member')) if (od.scope && od.scope.mode === dm && od.choice && od.choice.hymnId) SER[dm] = od.choice.hymnId;   // owner-decisions/2: the series member of a mode
          let id = SER[dm], why = `the common series of the day's mode ${dm}`;
          if (globalThis.__F10_ERJ1_EXC_ON && nk.includes(armKey('Սահակայ եւ Յովսեփայ'))) { id = 'SH3aafac72a7'; why = 'the princes Sahak and Hovsep (exception found in the printed directories)'; }
          else if (globalThis.__F10_ERJ1_EXC_ON && (nk.includes(armKey('Ղունկիանոս')) || nk.includes(armKey('Կոռնելիոս')) || nk.includes(armKey('Կորնելիոս')))) { id = 'SH808bbaf980'; why = 'Ghunkianos / Cornelius (exception found in the printed directories)'; }
          const cid = id && canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
          if (at >= 0 && !(e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) {
            const h = cl[at], basis = `rule ER-J1 (L1 sweep): the Jashoo of a saints day with no Hador-named opening is ${why}`;
            canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.85 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
          }
        }
      }
    }
    // F10 round 23, ER-J4 / ER-J5 / ER-J6 (L1 sweep, jashoo): the Jashoo of a prophets' day is «Ճառագայթ» ԱՁ p376 (Hador names it in every prophet record), of an ascetics' day «Որ անմարմնական վարուք» p54, of an apostles' day «Որ սիրողդ էք» p75, when no Hador record names an opening. Kill switches __F10_ERJ4_OFF, __F10_ERJ5_OFF, __F10_ERJ6_OFF.
    if (!globalThis.__F10_OFF) {
      const c0 = (day.commemorations || [])[0], eo = day.easterOffset, ix = canonObj.parts.findIndex((x) => x.part === 'jashoo'), e = canonObj.parts[ix];
      if (e && e.status !== 'not_applicable' && c0 && ['saints_group', 'saint'].includes(c0.kind) && day.weekday !== 'Sat' && day.weekday !== 'Sun' && !(eo != null && eo >= -48 && eo <= 6)) {
        const cat = featuresOf(day, hymnsRaw).cat, namedJ = hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes('jashoo') && (h.status === 'linked_exact' || (!globalThis.__F10_JNAMED_OFF && h.status === 'linked_section' && (h.candidates || []).length <= 1)));
        const MAP = { prophet: ['SH8b75ad1d35', '__F10_ERJ4_OFF', 'ER-J4 prophets'], ascetic: ['SH3bfa271c64', '__F10_ERJ5_OFF', 'ER-J5 ascetics'], apostle: ['SH808bbaf980', globalThis.__F10_ERJ6_ON ? '__none' : '__F10_ERJ6_OPTIN', 'ER-J6 apostles'] }[cat];   // ER-J6 measured -0.1 held-out: opt-in only (__F10_ERJ6_ON)
        if (!namedJ && MAP && !globalThis[MAP[1]] && !(cat === 'apostle' && !globalThis.__F10_ERJ6_ON) && !(cat === 'ascetic' && !globalThis.__F10_ERJ5_ON)) {   // pass 6: ER-J5 rests on one year (2016): opt-in __F10_ERJ5_ON
          const id = MAP[0], cid = canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
          if (at >= 0 && !(e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) {
            const h = cl[at], basis = `rule ${MAP[2]} (L1 sweep): the Jashoo of a ${cat}s' day with no Hador-named opening`;
            canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.85 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
          }
        }
      }
    }
    // F10 round 23, E6 (L1 sweep harts2): the Harts of the Presentation (14 Feb, «Տեառնընդառաջ», p145 SH3d3229147d) is printed on all eight Feb 14 whatever the Easter offset (-66 .. -42): it outranks the Lent list, the Aghtsmi list, the Sunday day-canon and the eo-keyed consensus. Kill switch __F10_E6_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_E6_OFF && String(day.date).slice(5) === '02-14' && armKey((day.commemorations || []).map((c) => c.armenian).join(' ')).includes(armKey('քառասնօրեայ գալստեան'))) {
      const ix = canonObj.parts.findIndex((x) => x.part === 'harts'), e = canonObj.parts[ix], id = 'SH3d3229147d', cid = canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
      if (e && e.status !== 'not_applicable' && at >= 0 && !(e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) {
        const h = cl[at], basis = 'rule E6 (L1 sweep): the Harts of the Presentation outranks the Lent / Aghtsmi lists and the learned table (printed on all eight 14 February)';
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: false, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.9 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
      }
    }
    // F10 round 23, R-MARTYR-SET-BY-DAY-MODE (L1 sweep, hampartsi): the Hampartsi of a martyrs / soldiers / unclassified saints day (Mon, Tue, Thu; not Great Lent; no Hampartsi named by a Hador record) is the set hymn of the DAY's mode (pp. 452-466; printed mode == day mode on 158 of 159 directory days). Kill switch __F10_MARTSET_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_MARTSET_OFF) {
      const c0 = (day.commemorations || [])[0], eo = day.easterOffset, ix = canonObj.parts.findIndex((x) => x.part === 'hampartsi'), e = canonObj.parts[ix];
      if (e && e.status !== 'not_applicable' && c0 && ['saints_group', 'saint'].includes(c0.kind) && ['Mon', 'Tue', 'Thu'].includes(day.weekday) && !(eo != null && eo >= -48 && eo <= 6)) {
        const cat = featuresOf(day, hymnsRaw).cat, namedH = hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes('hampartsi') && h.status === 'linked_exact');
        if (!namedH && !(e.hymns && e.hymns[0] && /^rule DF-/.test(e.hymns[0].basis || '')) && ['martyr', 'soldier', ''].includes(cat || '')) {   // round 24: a data fix keyed to the group stands
          const SET = { 'ԱՁ': 'SHd6559a1827', 'ԱԿ': 'SHa50c50ce72', 'ԲՁ': 'SH97d10eb8b2', 'ԲԿ': 'SH6c1e365bf5', 'ԳՁ': 'SH1966761862', 'ԳԿ': 'SH730cbc0a47', 'ԴՁ': 'SHc3da4aa663', 'ԴԿ': 'SHe0fd13e6ed' };
          const dm = String(day.mode && day.mode.armenian || '').replace(/[^Ա-Ֆա-և]/g, '').toUpperCase(), id = SET[dm], cid = id && canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
          if (at >= 0 && !(e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) {
            const h = cl[at], basis = `rule R-MARTYR-SET-BY-DAY-MODE (L1 sweep): the Hampartsi of a martyrs day with no Hador-named Hampartsi is the set hymn of the day's mode ${dm}`;
            canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.85 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
          }
        }
      }
    }
    // F10 round 23, R-FRI-CROSS-MANKUNK and R-SAINT-TONE-MANKUNK (L1 sweep, mankunk): (a) the Mankunk of a Friday (not Great Lent / Eastertide, not an octave day) with no Hador-named opening is the Cross Mankunk «Խաչի 'ի ձայնէն» of the day's tone (Hador 1 rec 173; 259 of 264 printed Fridays); (b) a martyrs / soldiers / unclassified saints day (Mon-Thu) with no own Mankunk takes the saints' tone set. Kill switches __F10_MKFRI_OFF, __F10_MKSAINT_OFF.
    if (!globalThis.__F10_OFF) {
      const c0 = (day.commemorations || [])[0], eo = day.easterOffset, ix = canonObj.parts.findIndex((x) => x.part === 'mankunk'), e = canonObj.parts[ix];
      if (e && e.status !== 'not_applicable' && c0) {
        const namedM = hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes('mankunk') && h.status === 'linked_exact');
        const dm = String(day.mode && day.mode.armenian || '').replace(/[^Ա-Ֆա-և]/g, '').toUpperCase(), cat = featuresOf(day, hymnsRaw).cat;
        let id = null, rid = null;
        if (!namedM && !globalThis.__F10_MKFRI_OFF && day.weekday === 'Fri' && !(eo != null && ((eo >= -48 && eo <= 55) || eo === -65)) && !['dominical_feast', 'numbered_day'].includes(c0.kind)) { id = { 'ԱՁ': 'SH1d9ca67ef9', 'ԱԿ': 'SHe04f19cf1f', 'ԲՁ': 'SH76b20adddf', 'ԲԿ': 'SH51278bcfca', 'ԳՁ': 'SHfbe8855a02', 'ԳԿ': 'SH56c8ec8dca', 'ԴՁ': 'SHfd181ae1ef', 'ԴԿ': 'SHcbc3e98afa' }[dm]; rid = 'R-FRI-CROSS-MANKUNK'; }
        else if (!namedM && !globalThis.__F10_MKSAINT_OFF && ['saints_group', 'saint'].includes(c0.kind) && ['Mon', 'Tue', 'Wed', 'Thu'].includes(day.weekday) && !(eo != null && eo >= -48 && eo <= 55) && ['martyr', 'soldier', ''].includes(cat || '')) { id = { 'ԱՁ': 'SHa405ad2b38', 'ԱԿ': 'SH701bb20844', 'ԲՁ': 'SH33f1c309ea', 'ԲԿ': 'SH7681ee4f49', 'ԳՁ': 'SHbcde27254c', 'ԳԿ': 'SH0dc306e240', 'ԴՁ': 'SH1cb25216ef', 'ԴԿ': 'SH1dd9374761' }[dm]; rid = 'R-SAINT-TONE-MANKUNK'; }
        const cid = id && canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
        if (at >= 0 && !(e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) {
          const h = cl[at], basis = `rule ${rid} (L1 sweep): the Mankunk by the day's tone ${dm}`;
          canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.85 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
        }
      }
    }
    // F10 round 23, R-ANNUN-ORH (L1 sweep orhnutyun_series): on 7 April (Annunciation; canon pp. 16-17) the night Orhnutyun is «Խորհուրդն անճառ ծածկեալն» (p16, SHbb585a2335) in every year in which the day is not a Sunday of the Easter cycle (6 of 6 prints); the Orhnutyun the day would otherwise take is sung in the Repose slot. Scored against a copy of the oracle in which orhnutyun#2 (the night Orhnutyun) replaces the first tag (the Repose-slot substitute). Kill switch __F10_ANNUN_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_ANNUN_OFF && String(day.date).slice(5) === '04-07' && (day.weekday !== 'Sun' || globalThis.__F10_ANNUNSUN_ON)) {   // pass 4, jashoo R9: also when 7 April is a Sunday (kill switch __F10_ANNUNSUN_OFF)
      const ix = canonObj.parts.findIndex((x) => x.part === 'orhnutyun'), e = canonObj.parts[ix], id = 'SHbb585a2335', cid = canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
      if (e && e.status !== 'not_applicable' && at >= 0 && !(e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) {
        const h = cl[at], basis = 'rule R-ANNUN-ORH (L1 sweep): the night Orhnutyun of the Annunciation (7 April) is «Խորհուրդն անճառ ծածկեալն» p16';
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: false, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.9 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
      }
    }
    // F10 round 23, DATA FIXES of the L1 sweep (data/calendar/data_fixes_r23.json): situation-keyed hymns (fixed date or Easter offset, optional commemoration key); only where no Hador record names a linked_exact opening for the part. Kill switch __F10_DATAFIX_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_DATAFIX_OFF && dataFixes && dataFixes.fixes) {
      const nk = armKey((day.commemorations || []).map((c) => c.armenian).join(' ')), md = String(day.date).slice(5);
      for (const fx of dataFixes.fixes) {
        if (fx.disabled && !globalThis.__F10_DF_ENABLE_DISABLED) continue;   // pass 6: fixes resting on one year or a single edition are shipped disabled (owner review list)
        if (globalThis.__F10_DFSKIP && String(globalThis.__F10_DFSKIP).includes(fx.id)) continue;   // test/bisect aid
        if (fx.source === 'p2_hamp_mank' && globalThis.__F10_DFP2HM_OFF) continue;   // round 24 data fixes of pass 2 (hampartsi/mankunk): their own kill switch
        if (fx.md && fx.md !== md) continue; if (fx.eo != null && day.easterOffset !== fx.eo) continue; if (fx.not_weekday && day.weekday === fx.not_weekday) continue; if (fx.weekday && day.weekday !== fx.weekday) continue; if (fx.min_year && Number(String(day.date).slice(0, 4)) < fx.min_year) continue; if (fx.not_md && fx.not_md.includes(md) && !globalThis.__F10_R9_OFF) continue; if (fx.comm_key && !nk.includes(fx.comm_key)) continue;
        const ix = canonObj.parts.findIndex((x) => x.part === fx.part), e = canonObj.parts[ix]; if (!e || e.status === 'not_applicable') continue;
        if (!fx.over_named && hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes(fx.part) && h.status === 'linked_exact')) continue;   // over_named (round 24): the fix states that the Hador cue resolves to another hymn than the printed one
        const id = fx.hymnId, cid = canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
        if (at >= 0 && fx.over_named && e.hymns && e.hymns[0] && e.hymns[0].hymnId === id) { e.hymns[0] = { ...e.hymns[0], basis: `rule ${fx.id} (data fix, over_named): the catalog pick already is the printed hymn; protected against the Hador cue` }; continue; }   // pass 5
        if (at < 0 || (e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) continue;
        const h = cl[at], basis = `rule ${fx.id} (L1 sweep data fix${fx.over_named ? ', over_named' : ''}): ${String(fx.evidence).slice(0, 110)}`;
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.85 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
      }
    }
    // round 24, R-SET-FOLLOWS-CANON (L1 sitedays SD-028): a Hador 1 rubric ending «իւր սարօքն» ('with its set') means the Harts, Mets., Vogh. and Der Hergnits of the day are those of the Orhnutyun's own canon.
    // Applied only to parts the engine filled by a learned/series rule (source 'rule'/'generic_rule'), never to a part a Hador/Taregir text names; exactly one hymn of that part in the canon. Kill switch __F10_SETCANON_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_SETCANON_OFF && (day.records || []).some((o) => { const rec = rb.H1.get(o); return !!rec && armKey(rec.rubrics_verbatim || '').includes(armKey('իւր սարօքն')); })) {
      const oh = canonObj.parts.find((x) => x.part === 'orhnutyun' && x.hymns && x.hymns[0]), ocid = oh && canonOf(oh.hymns[0].hymnId), ocl = ocid && refinedCanons.canons[ocid] && refinedCanons.canons[ocid].hymns;
      if (ocl) for (const part of ['harts', 'metsatsutse', 'voghormya', 'der_hergnits']) {
        const ix = canonObj.parts.findIndex((x) => x.part === part), e = canonObj.parts[ix]; if (!e || e.status === 'not_applicable' || !['rule', 'generic_rule'].includes(e.source)) continue;
        const cands = ocl.filter((x) => x.part === part); if (cands.length !== 1) continue;
        const h = cands[0]; if (e.hymns && e.hymns[0] && e.hymns[0].hymnId === h.id) continue;
        const basis = `rule R-SET-FOLLOWS-CANON (Hador 1 rubric «իւր սարօքն»): the ${part} is that of the Orhnutyun's own canon ${ocid}`;
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: ocid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: true, cues: h.cues || null, ode: h.ode || null, basis, confidence: 0.8 }], from: [{ canonId: ocid, title: refinedCanons.canons[ocid].title, startPage: (refinedCanons.canons[ocid].pages || [])[0] || null }] };
      }
    }
    // F10 round 22, R-PRINTED-OVERLAY (year scrub): a confident printed pick of the year's directory replaces the engine's hymn for that date and part; it comes BEFORE R-HADOR-NAMED, so a stated Hador opening still wins (and the conflict is flagged) and BEFORE the inheritance, so the unprinted parts follow the printed Harts.
    { const dov = overlayOf(p.y) && overlayOf(p.y).days && overlayOf(p.y).days[day.date];
      if (dov) for (const [part, pk] of Object.entries(dov)) {
        const ix = canonObj.parts.findIndex((x) => x.part === part), e = canonObj.parts[ix]; if (!e || e.status === 'not_applicable') continue;
        if (e.hymns && e.hymns[0] && e.hymns[0].hymnId === pk.hymnId) continue;
        const cid = canonOf(pk.hymnId), cl = cid && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === pk.hymnId) : -1; if (at < 0) continue;
        const h = cl[at], basis = `rule R-PRINTED-OVERLAY (year scrub ${p.y}): the printed directory prints «${String(pk.incipit || '').slice(0, 30)}» (${String(pk.tag || '').slice(0, 40)}) for this part; read confidence ${pk.confidence}`;
        canonObj.parts[ix] = { ...e, status: 'present', source: 'printed_overlay', complete: true, needsReview: pk.confidence !== 'high', note: basis, scrub: { printed: pk.hymnId, engine: (e.hymns && e.hymns[0] && e.hymns[0].hymnId) || null }, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: pk.confidence === 'high' ? 0.95 : 0.85 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
      } }
    // F10 round 20, R-HADOR-NAMED (hybrid of the pure-Hador engine, tools/hador_pure.mjs; Hador 2 preface item 1 + Hador 1 rubrics): an opening the Tonatsoyts NAMES for the Harts, Jashoo or Mankunk of the day (the Taregir row first, then the records) stands, whatever
    //   the pointer, the situation table or the canon order put there: if the engine's hymn is not one of the hymns that carry that opening (same part and mode), the first such hymn in book order replaces it.
    //   Held-out (2019 left out of training): Harts +5, Jashoo +6, Mankunk +1 directory tags, 2019 +1/+2/0, site days +0/0/+2. Kill switch __F10_HNAMED_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_HNAMED_OFF) {
      if (!hnIdx) { hnIdx = {}; for (const [cid, c] of Object.entries(refinedCanons.canons || {})) (c.hymns || []).forEach((h, i) => { if (h.part) (hnIdx[h.part] = hnIdx[h.part] || []).push({ cid, i, h, key: armKey(h.incipit) }); }); }
      const normM = (m) => { const t = String(m || '').toUpperCase().replace(/\s+/g, ''); return t.length === 2 ? t : ''; };
      const namedList = [];
      for (const row of day.hador2Rows) for (const h of row.hymns || []) if (typeof h !== 'string') namedList.push({ src: `Hador 2 row ${row.id}`, type: h.type, incipit: h.incipit, mode: h.mode });
      for (const o of [...day.records, ...day.overlays]) { const rec = rb.H1.get(o); for (const h of (rec && rec.hymns) || []) namedList.push({ src: `Hador 1 record ${o}`, type: h.canon_type, incipit: h.incipit, mode: h.mode_verbatim }); }
      // Hador 1 records 49, 253, 364: the Jashoo of a hierarchs' feast is «Զհայրապետականն», the hierarchs' common hymn «Զառաջնորդս եւ զվարդապետս» (p. 440); kill switch __F10_HIERARCH_OFF
      if (!globalThis.__F10_HIERARCH_OFF && [...day.records, ...day.overlays].some((o) => armKey((rb.H1.get(o) || {}).rubrics_verbatim || '').includes(armKey('Զհայրապետականն'))) && !namedList.some((n) => partsOfType(n.type).includes('jashoo') && armKey(n.incipit).length >= 4)) namedList.push({ src: 'Hador 1 rubric «Զհայրապետականն»', type: 'Ճաշու', incipit: 'Զառաջնորդս եւ զվարդապետս', mode: '', anyPart: true });
      for (const part of ['harts', 'jashoo', 'mankunk']) {
        const ix = canonObj.parts.findIndex((x) => x.part === part), e = canonObj.parts[ix]; if (!e || e.status === 'not_applicable' || e.suppressed) continue;
        if (!globalThis.__F10_DFOVER_OFF && e.hymns && e.hymns[0] && /^rule DF-/.test(e.hymns[0].basis || '') && e.hymns[0].basis.includes('over_named')) continue;   // pass 5: a data fix that states it overrides the Hador cue is not replaced by R-HADOR-NAMED
        let pick = null, nm = null;
        for (const n of namedList) {
          if (!partsOfType(n.type).includes(part)) continue; const k = armKey(n.incipit); if (k.length < 4) continue;
          const N = Math.min(k.length, 12), pool0 = (n.anyPart ? Object.values(hnIdx).flat() : (hnIdx[part] || [])).filter((x) => x.key.slice(0, N) === k.slice(0, N)), pool = (pool0.length || part !== 'jashoo' || globalThis.__F10_ERJ2_OFF || !String(n.src).startsWith('Hador 1')) ? pool0 : Object.values(hnIdx).flat().filter((x) => x.key.slice(0, N) === k.slice(0, N) && normM(x.h.mode) === normM(n.mode) && x.h.part !== 'harts'), // ER-J2 (L1 sweep): a Hador-named Jashoo opening the catalog files under another part (Stephen of Rome «Զառաջնորդս» ԳՁ p440) resolves to that hymn's head, not to an inner stanza of the day's canon; kill switch __F10_ERJ2_OFF
 m = normM(n.mode), mm = m ? pool.filter((x) => normM(x.h.mode) === m) : pool, use = mm.length ? mm : pool;
          if (use.length) { pick = use; nm = n; break; }
        }
        if (!pick) continue;
        const cur = e.hymns && e.hymns[0]; if (cur && (pick.some((x) => x.h.id === cur.hymnId) || pick.some((x) => armKey(cur.incipit).slice(0, 8) === x.key.slice(0, 8)))) continue;
        const { cid, h } = pick[0], basis = `rule R-HADOR-NAMED (${nm.src}): the Tonatsoyts names the opening «${String(nm.incipit).slice(0, 30)}» for this part; the pointer, the situation table and the canon order do not override a named opening${cur ? `; was «${String(cur.incipit).slice(0, 24)}»` : ''}${e.scrub ? '; CONFLICT: the printed directory prints another hymn here, the stated Hador rule wins and the conflict is flagged for review' : ''}`; if (e.scrub) (canonObj.scrubConflicts = canonObj.scrubConflicts || []).push({ part, printed: e.scrub.printed, hador: h.id, source: nm.src });
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: true, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.8 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
      }
    }
    // F10 round 10/15 (owner's inheritance model, rule 1+2): a Metsatsutse / Voghormya / Der Hergnits that nothing names takes the first hymn of its type in the PLACE of the day's Harts: the run of hymns after the
    //   Harts head in its canon up to the next head (same series, mode and place letter), wherever the engine's own pick for the part came from (round 15: the pick no longer has to sit in the Harts' canon; matched
    //   site days: 106 of 144 against the engine's 77). Kill switches __F10_INH_OFF (all), __F10_INH_<PART>_OFF, __F10_INHSERIES_OFF (back to the round-10 pool rule).
    // round 21: the Gordzk («Ըզտէր օրհնեցէք», printed in a mode of its own, e.g. ԴԿ after a ԲՁ head) belongs to its place and does not end the run (kill switch __F10_GORDZK_OFF)
    if (!globalThis.__F10_OFF && !globalThis.__F10_INH_OFF) {
      const hx = canonObj.parts.find((x) => x.part === 'harts'), h0 = hx && hx.hymns && hx.hymns[0];
      const cl = h0 && (refinedCanons.canons || {})[h0.canonId] && refinedCanons.canons[h0.canonId].hymns;
      const at = cl ? cl.findIndex((x) => x.id === h0.hymnId) : -1;
      const isHead = (x) => /^հրց/i.test(String(x.cat_printed || '').replace(/\s+/g, ''));
      if (at >= 0) for (const part of ['metsatsutse', 'voghormya', 'der_hergnits']) {
        if (globalThis['__F10_INH_' + part.toUpperCase() + '_OFF']) continue;
        const ix = canonObj.parts.findIndex((x) => x.part === part), e = canonObj.parts[ix];
        if (!e || e.status === 'not_applicable' || (!(e.hymns || []).length && (globalThis.__F10_INHEMPTY_OFF || !!e.suppressed))) continue;   // round 21: a part the day has no hymn for (2026-07-19, 09-06 Voghormya / Der Hergnits) still follows the Harts' place when the place has one; kill switch __F10_INHEMPTY_OFF
        const series = !globalThis.__F10_INHSERIES_OFF;
        if (series ? ['rubric', 'rule', 'printed_overlay'].includes(e.source) : !['canon', 'generic_rule', 'generic_same_canon', 'generic_kind'].includes(e.source)) continue;
        let nx;
        if (series) { const md = cl[at].mode; let a = at; while (a > 0 && !isHead(cl[a]) && cl[a - 1].mode === md && cl[a].part === 'harts') a--; let b = at + 1; const isGordzk = (x) => !globalThis.__F10_GORDZK_OFF && (/^գ$/i.test(String(x.cat_printed || '').replace(/\s+/g, '')) || armKey(x.incipit || '').startsWith(armKey('Ըզտէր օրհնեցէք'))); while (b < cl.length && !isHead(cl[b]) && !(cl[b].part === 'harts' && cl[b].mode !== md && !isGordzk(cl[b]))) b++; nx = cl.slice(a + 1, b).find((x) => x.part === part); }
        else nx = cl.slice(at + 1).find((x) => x.part === part);
        if (!nx || (e.hymns && e.hymns[0] && e.hymns[0].hymnId) === nx.id) continue;
        if (series && !globalThis.__F10_INHPRIM_OFF) { const pc = (canonObj.canons || []).find((c) => c.role === 'primary'); if (pc && pc.canonId === (e.hymns[0] || {}).canonId && !String(pc.kind).startsWith('generic') && pc.canonId !== h0.canonId && (globalThis.__F10_INHPRINT_OFF || !inheritPrint || Object.keys((inheritPrint.keys || {})[armKey(((day.commemorations || [])[0] || {}).armenian || '').slice(0, 30)] || {}).length)) continue; }   // the part comes from the day's own feast canon and the Harts from another series: the feast's own hymn stays
        const basis = `rule R-INHERIT-HARTS (owner's inheritance model): the first ${part} in the place of the Harts «${String(h0.incipit).slice(0, 24)}» in its canon; was «${String((e.hymns && e.hymns[0] || {}).incipit || '').slice(0, 24)}»`;
        const hit = (e.hymns || []).find((x) => x.hymnId === nx.id);
        if (hit) canonObj.parts[ix] = { ...e, source: 'rule', needsReview: true, note: basis, hymns: [{ ...hit, basis, confidence: 0.75 }, ...(e.hymns || []).filter((x) => x !== hit)] };
        else if (series) canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: nx.id, canonId: h0.canonId, sectionId: nx.block, incipit: nx.incipit, mode: nx.mode || null, page: nx.page, pagesAll: nx.pages || [nx.page], stanzaIds: nx.stanza_ids || [], heading: nx.heading || null, printedCategory: nx.cat_printed || null, subpart: nx.subpart || null, partBasis: nx.part_basis, namedByRubric: false, cues: nx.cues || null, ode: nx.ode || null, odeSet: nx.ode_set || null, toneSet: null, basis, confidence: 0.75 }], from: [{ canonId: h0.canonId, title: refinedCanons.canons[h0.canonId].title, startPage: (refinedCanons.canons[h0.canonId].pages || [])[0] || null }] };
      }
    }
    // F10 round 10, R-METS-FEAST (learned from the printed directories): the Metsatsutse a feast carries on its fixed date is the one the directories print for it every year
    //   (key = MM-DD + the Armenian commemoration key; data/calendar/mets_feast.json; held-out: tools/f12_build_mets.py). Explicit print beats inheritance. Kill switch __F10_METSFEAST_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_METSFEAST_OFF && metsFeast && metsFeast.rules) {
      const c0 = (day.commemorations || [])[0], rule = c0 && metsFeast.rules[String(day.date).slice(5) + '|' + armKey(c0.armenian || '').slice(0, 30)];
      const ix = canonObj.parts.findIndex((x) => x.part === 'metsatsutse'), e = canonObj.parts[ix], hy = rule && hymnResolver.hymnById.get(rule.hymnId);
      if (hy && e && e.source !== 'rubric' && !(e.hymns[0] && e.hymns[0].hymnId === rule.hymnId)) {
        const v = hymnResolver.view(hy), basis = `rule R-METS-FEAST (learned from the printed directories): the Metsatsutse printed for this feast on this date in ${rule.support} of ${rule.of} directory years`;
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ ...v, basis, confidence: 0.9, namedByRubric: false }] };
      }
    }
    // F10 round 18, R-EASTER-JASHOO (Hador 1 records 111, 115, 117: «Ճաշու ժամամուտ՝ Քրիստոս յարեաւ (մինչեւ ՚ի Համբարձումն յամէն կիրակի և շաբաթի)»): on every Sunday and Saturday from Easter Monday to the Ascension
    //   the Jashoo is «Յարեաւ Քրիստոս ՚ի մեռելոց» (p.192, the hymn the directories print on the 25 such days where they print a Jashoo; where they print none the Hador governs). Kill switch __F10_EASTJ_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_EASTJ_OFF && (day.weekday === 'Sun' || day.weekday === 'Sat') && day.easterOffset != null && day.easterOffset >= 1 && day.easterOffset <= 39) {
      const ix = canonObj.parts.findIndex((x) => x.part === 'jashoo'), e = canonObj.parts[ix], id = 'SHe8f2e862b8', cid = canonOf(id), cl = cid && refinedCanons.canons[cid].hymns, k = cl ? cl.findIndex((x) => x.id === id) : -1;
      if (e && k >= 0 && !(e.hymns[0] && e.hymns[0].hymnId === id)) {
        const h = cl[k], basis = 'rule R-EASTER-JASHOO (Hador 1 records 111, 115, 117): Sundays and Saturdays until the Ascension take «Քրիստոս յարեաւ» at the Jashoo';
        canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: false, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: true, cues: h.cues || null, ode: h.ode || null, odeSet: h.ode_set || null, toneSet: null, basis, confidence: 0.9 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
      }
    }
    // F10 round 11, R-MANKUNK-NA (learned from the printed directories, F14_MANKUNK_DAYS.md): the days on which the directories print NO Mankunk. R1 Sunday (not Easter, not the Palm Sunday vigil entry),
    //   R2 Easter offset 1..55, R3 octave day of the Nativity («N օր Ս. Ծննդեան»), R4 octave day of the Dormition, R5 Barekendan, R6 fixed Feb 14, Sep 8, Nov 21, Dec 9 (certain);
    //   R7 Saturday of the Forty Martyrs (offset -22; probable, 2019 prints one), R8 Annunciation on a Lent weekday (provisional, n = 2). Palm Sunday, Easter and the Nativity entries are mixed across directory editions and are left as they are.
    //   Kill switches: __F10_MANKUNK_OFF (all), __F10_MANKUNK_PROB_OFF (R7, R8 only).
    if (!globalThis.__F10_OFF && !globalThis.__F10_MANKUNK_OFF) {
      const eo = day.easterOffset, md = String(day.date).slice(5), c0 = (day.commemorations || [])[0], ck = c0 ? armKey(c0.armenian || '') : '';
      let why = null, tier = 'certain';
      if (day.weekday === 'Sun' && eo !== 0 && eo !== -7 && !/ծաղկազարդ/.test(ck)) why = 'R1 Sunday';
      else if (eo != null && eo >= 1 && eo <= 55) why = 'R2 Easter to Pentecost week';
      else if (c0 && /(օր(աստւածայայտնւթեան|սծն+դեան)|(երորդ|երորդ?)աււր(ծն+դեան|աստւածայայտնւթեան)ւթօրէից)$/.test(ck)) why = 'R3 octave day of the Nativity';
      else if (c0 && /օրվերափոխմանսւրբաստւածածնի$/.test(ck)) why = 'R4 octave day of the Dormition';
      else if (eo === -49) why = 'R5 Barekendan';
      else if (eo === -7 && day.weekday === 'Sun' && !globalThis.__F10_PALMNA_OFF) { why = 'R9 Palm Sunday (no Mankunk: the printed directories and the review default; L1 p2_hamp_mank M-PALM)'; tier = 'probable'; }
      else if (['02-14', '09-08', '11-21', '12-09'].includes(md)) why = 'R6 fixed feast ' + md;
      else if (!globalThis.__F10_MANKUNK_PROB_OFF && eo === -22) { why = 'R7 Saturday of the Forty Martyrs'; tier = 'probable (2019 directory prints one)'; }
      else if (!globalThis.__F10_MANKUNK_PROB_OFF && md === '04-07' && eo != null && eo >= -48 && eo <= -9) { why = 'R8 Annunciation on a Lent weekday'; tier = 'provisional (n = 2)'; }
      const ix = canonObj.parts.findIndex((x) => x.part === 'mankunk'), e = canonObj.parts[ix];
      if (why && e && e.status !== 'not_applicable') {
        canonObj.parts[ix] = { ...e, status: 'not_applicable', source: 'rule', complete: true, hymns: [], candidates: [], needsReview: tier !== 'certain', note: `rule R-MANKUNK-NA (${why}; ${tier}): the printed directories print no Mankunk on these days (F14: 8 years; held-out splits in F10_REPORT section 49); was ${e.status}/${e.source}` };
      }
    }
    // round 24, R-MANKUNK-CROSS-TABLE (L1 p2_hamp_mank): the Mankunk of Cross week Mon-Fri (Hador records 271-275, cue «Խաչի ի ձայնէն») and of the Fridays of the Nativity fast (numbered days) is the Cross table by the day's tone, and is not suppressed.
    //   8 of 8 directories print it on Cross-week Mondays, the Nativity-fast Fridays and (2026) Tue-Thu. ԱՁ (p369) has no catalog id yet: left to the engine. Kill switch __F10_MKCROSS_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_MKCROSS_OFF) {
      const CROSS = { 'ԱԿ': 'SHe04f19cf1f', 'ԲՁ': 'SH76b20adddf', 'ԲԿ': 'SH51278bcfca', 'ԳՁ': 'SHfbe8855a02', 'ԳԿ': 'SH56c8ec8dca', 'ԴՁ': 'SHfd181ae1ef', 'ԴԿ': 'SHcbc3e98afa' };
      const crossWeek = (day.weekday === 'Mon' || (['Tue', 'Wed', 'Thu'].includes(day.weekday) && Number(String(day.date).slice(0, 4)) >= 2026)) && (day.records || []).some((o) => o >= 271 && o <= 275);   // measured: Monday 8 of 8 directories; Tue-Thu only the 2026 edition prints the table (older years: 19 tags broken), Friday not (2026-09-18 broken)
      const natFri = day.weekday === 'Fri' && (((day.commemorations || [])[0] || {}).kind === 'numbered_day') && day.fast && day.fast.status === 'fast' && (String(day.date).slice(5) >= '12-29' || String(day.date).slice(5) <= '01-05');
      const dm = String(day.mode && day.mode.armenian || '').replace(/[^Ա-Ֆա-և]/g, '').toUpperCase(), id = CROSS[dm];
      const ix = canonObj.parts.findIndex((x) => x.part === 'mankunk'), e = canonObj.parts[ix], hadorMk = hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes('mankunk') && h.status === 'linked_exact' && !/խաչ/i.test(armKey(h.incipit || '')) && false);
      if ((crossWeek || natFri) && id && e && e.status !== 'not_applicable' && !hadorMk) {
        const cid = canonOf(id), cl = cid && refinedCanons.canons[cid] && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
        if (at >= 0 && !(e.hymns && e.hymns[0] && e.hymns[0].hymnId === id)) {
          const h = cl[at], basis = `rule R-MANKUNK-CROSS-TABLE (L1 p2_hamp_mank): ${crossWeek ? 'Cross week' : 'Friday of the Nativity fast'}: the Cross table's Mankunk of the day's tone ${dm}`;
          canonObj.parts[ix] = { ...e, status: 'present', suppressed: false, source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: true, cues: h.cues || null, ode: h.ode || null, basis, confidence: 0.8 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
        }
      }
    }
    // pass 5, jashoo R6 (L1 p2_jash_orh): a plain Sunday outside Lent and Eastertide whose Jashoo came from the day's canon takes the Sunday series member of the day mode (pp.230-269) unless a Hador record names an opening. Kill switch __F10_SUNJASH_OFF.
    if (!globalThis.__F10_OFF && globalThis.__F10_SUNJASH_ON && day.weekday === 'Sun' && day.easterOffset != null && !(day.easterOffset >= -48 && day.easterOffset <= 55) && ((day.commemorations || [])[0] || {}).kind === 'sunday') {
      const SUNJ = { 'ԱՁ': 'SH0ac2665662', 'ԲՁ': 'SH626a529eb7', 'ԲԿ': 'SHdd7768cefd', 'ԳՁ': 'SHc7dd913aa6', 'ԳԿ': 'SH94bc476eee', 'ԴՁ': 'SH4e46837848', 'ԴԿ': 'SHe7ba21e2e0', 'ԱԿ': 'SHbb31987ac1' };
      const dm = String(day.mode && day.mode.armenian || '').replace(/[^Ա-Ֆա-և]/g, '').toUpperCase(), id = SUNJ[dm], ix = canonObj.parts.findIndex((x) => x.part === 'jashoo'), e = canonObj.parts[ix];
      const named = hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes('jashoo') && ['linked_exact', 'linked_section'].includes(h.status));
      if (id && e && e.status !== 'not_applicable' && e.source === 'canon' && !named) {
        const cid = canonOf(id), cl = cid && refinedCanons.canons[cid] && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
        if (at >= 0 && !(e.hymns[0] && e.hymns[0].hymnId === id)) { const h = cl[at], basis = `rule R-SUNDAY-JASHOO-SERIES (L1 p2_jash_orh R6): the Sunday Jashoo is the series member of the day mode ${dm}`;
          canonObj.parts[ix] = { ...e, status: 'present', source: 'rule', complete: true, needsReview: true, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: false, cues: h.cues || null, ode: h.ode || null, basis, confidence: 0.75 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] }; }
      }
    }
    // round 24, R-OWNER-DECISION (schema owner-decisions/1): the owner's explicit choice for a part and a scope outranks every rule; stated Hador text still wins unless the decision says overrides_hador. Kill switch __F10_OWNER_OFF.
    if (!globalThis.__F10_OFF && !globalThis.__F10_OWNER_OFF && ownerOps.length) {
      const md = String(day.date).slice(5), nk = armKey((day.commemorations || []).map((c) => c.armenian).join(' ')), spec = (sc) => (sc.date ? 5 : 0) + (sc.eo != null && sc.weekday ? 4 : sc.eo != null ? 3 : 0) + (sc.md ? 2 : 0) + (sc.comm_key ? 1 : 0);
      const match = (d) => { const sc = d.scope || {}; return d.source === 'owner' && sc.part && (sc.date || sc.md || sc.eo != null || sc.comm_key || sc.comm_text) && (!sc.date || sc.date === day.date) && (!sc.md || sc.md === md) && (sc.eo == null || sc.eo === day.easterOffset) && (!sc.weekday || sc.weekday === day.weekday) && (!sc.comm_key || nk.includes(sc.comm_key)) && (!sc.comm_text || nk.includes(armKey(sc.comm_text))); };
      const byPart = new Map();
      for (const d of ownerOps) if ((!d.kind || d.kind === 'hymn') && match(d)) { const cur = byPart.get(d.scope.part); if (!cur || spec(d.scope) > spec(cur.scope) || (spec(d.scope) === spec(cur.scope) && String(d.timestamp) > String(cur.timestamp))) byPart.set(d.scope.part, d); }
      for (const [part, d] of byPart) {
        const ix = canonObj.parts.findIndex((x) => x.part === part), e = canonObj.parts[ix]; if (!e) continue;
        const hadorNamed = hr.hymns.some((h) => !h.ruleLayer && /^hador/.test(h.source || '') && h.resolved && partsOfType(h.type).includes(part) && h.status === 'linked_exact');
        if (hadorNamed && !d.overrides_hador) continue;
        const flag = hadorNamed ? ' (the owner overrides a Hador-named opening)' : '';
        if (d.choice && d.choice.not_applicable) { canonObj.parts[ix] = { ...e, status: 'not_applicable', source: 'owner', complete: true, hymns: [], candidates: [], needsReview: false, note: `owner decision ${d.id}: this part is not sung${flag}` }; continue; }
        const id = d.choice && d.choice.hymnId, cid = id && canonOf(id), cl = cid && refinedCanons.canons[cid] && refinedCanons.canons[cid].hymns, at = cl ? cl.findIndex((x) => x.id === id) : -1;
        if (at < 0) continue;
        if (e.hymns && e.hymns[0] && e.hymns[0].hymnId === id) continue;   // already the owner's hymn: leave the part (and its Gordzk etc.) untouched
        const h = cl[at], basis = `owner decision ${d.id}${d.ledger_id ? ' (' + d.ledger_id + ')' : ''}${flag}`;
        canonObj.parts[ix] = { ...e, status: 'present', source: 'owner', complete: true, needsReview: false, note: basis, hymns: [{ hymnId: h.id, canonId: cid, sectionId: h.block, incipit: h.incipit, mode: h.mode || null, page: h.page, pagesAll: h.pages || [h.page], stanzaIds: h.stanza_ids || [], heading: h.heading || null, printedCategory: h.cat_printed || null, subpart: h.subpart || null, partBasis: h.part_basis, namedByRubric: true, cues: h.cues || null, ode: h.ode || null, basis, confidence: 1 }], from: [{ canonId: cid, title: refinedCanons.canons[cid].title, startPage: (refinedCanons.canons[cid].pages || [])[0] || null }] };
      }
    }
    const hymns = hymnsFromResolution(hr.hymns);
    const comms = (day.commemorations || []).map((c) => {
      const tt = c.title || {};
      if (globalThis.__F10_COMPOSED_OFF && (tt.display_english_status || tt.english_status) === 'composed_from_reviewed_components') tt.display_english = tt.english = null;   // owner-decisions/2 switch: composed (joined) names are not shown
      return {
        armenian: tt.display_armenian || c.armenian, bookHeadingArmenian: c.armenian, english: tt.display_english || tt.english || ((namesByKey.get(armKey(c.armenian || '').slice(0, 60)) || {}).english_selected) || null,
        englishStatus: tt.display_english ? tt.display_english_status || null : (tt.english ? tt.english_status || null : (namesByKey.has(armKey(c.armenian || '').slice(0, 60)) ? (namesByKey.get(armKey(c.armenian || '').slice(0, 60)).provisional ? 'provisional' : 'sourced') : null)),
        englishProvenance: (tt.display_english_status || tt.english_status) === 'sourced' ? 'published English name (Vemkar / ACHR sources)' : ((tt.display_english_status || tt.english_status) ? 'composed from the components, not a published name' : 'none'),
        role: c.role, kind: c.kind, recordOrdinal: c.source && c.source.record, rule: c.rule, ruleStatus: c.status, basis: c.basis, qualifier: c.qualifier || [], series: (tt.day_series || []).map((s) => ({ armenian: s.armenian, english: s.english, englishStatus: s.english_status })),
      };
    });
    const f = day.fast;
    const OPEN = [];
    // K2 (2026-10-25): no open fasting questions remain here. Lenten Saturdays and Sundays are not fast days (owner ruling); the Elijah and St Gregory fasts (Monday-Friday) are confirmed by Hador 1 records 161/182 and the printed directories.
    const fasting = f ? { status: f.status, label: ({ fast: 'Fast day', feast: 'Feast day', not_fast: 'Not a fast day' })[f.status] || f.status, name: f.name || null, extent: f.extent || null, feastKept: !!f.feast_kept, rule: f.rule, ruleStatus: f.rule_status, basis: f.basis, provisional: ['interpretation', 'needs_human_review'].includes(f.rule_status) || !f.rule_status || OPEN.length > 0, openQuestions: OPEN } : { status: 'unknown', label: 'Not determined', provisional: true, basis: 'no rule in the rulebook decides this day', openQuestions: [] };
    // owner-decisions/2 kind 'label_role': Barekendan of the Cross shown as a label when another main is on the day
    for (const d of opsOf('label_role')) if (d.choice && d.choice.role === 'label' && d.scope && d.scope.kind === 'barekendan_cross' && comms.filter((x) => x.role === 'main').length > 1) for (const c of comms) if (c.role === 'main' && /Բարեկենդան\s+Ս\.?\s*Խաչի/.test(c.armenian || '')) c.role = 'label';
    // owner-decisions/2 kind 'fast': the owner's fasting ruling for an Easter offset / weekday / date
    for (const d of opsOf('fast')) { const sc = d.scope || {}; if (!((sc.date && sc.date === day.date) || (sc.eo != null && sc.eo === day.easterOffset && (!sc.weekday || sc.weekday === day.weekday)))) continue; const st = d.choice && d.choice.status; if (!['fast', 'not_fast', 'feast'].includes(st) || !fasting) continue;
      fasting.status = st; fasting.label = ({ fast: 'Fast day', feast: 'Feast day', not_fast: 'Not a fast day' })[st]; fasting.rule = 'R-OWNER-FAST'; fasting.ruleStatus = 'owner_ruling'; fasting.basis = 'owner decision ' + d.id; fasting.provisional = false; }
    if (!comms.length) unresolved.push({ field: 'commemorations', reason: day.unresolved_reason || 'no commemoration name could be derived' });
    if (!readings.length) unresolved.push({ field: 'readings', reason: day.noReadings ? day.noReadings.basis : 'no readings are appointed or none could be resolved' });
    if (!hymns.length && !canons.length) unresolved.push({ field: 'hymns', reason: 'the book names no hymns for this day, and no canon is linked' });
    for (const h of hymns) if (h.status === 'unlinked' || h.status === 'ambiguous') unresolved.push({ field: 'hymn_link', reason: `${h.incipit}: ${h.note}` });
    for (const r of readings) if (r.service.class === 'unknown') unresolved.push({ field: 'reading_service', reason: `${r.verbatimArmenian}: ${r.service.basis}` });
    const needsReview = comms.some((c) => c.ruleStatus === 'needs_human_review');
    try { attachHymnAnchors(hymnAnchors, canonObj); } catch (e) { /* anchors are extra data */ }
    try { attachBookPages(gospelPages, readings, { easterOffset: day.easterOffset, headings: (day.commemorations || []).filter((c) => c.role === 'main').map((c) => c.armenian),
      ownRecord: () => displacedRecord((dd) => engineResolveDay(rb, t + dd * core.DAY), gospelPages && gospelPages.feastRecords) }); } catch (e) { /* never break a day for the page table */ }
    return {
      schema: SCHEMA, generated_by: 'calgen (draft) + readings/hymn links', date: day.date, weekday: day.weekday, year: p.y, civil: { y: p.y, m: p.m, d: p.d },
      easter: core.iso(core.easter(p.y)), easterOffset: day.easterOffset,
      mode: { number: day.mode.number, armenian: day.mode.armenian, since: day.mode.since, basis: 'computed from the eight-week mode cycle' },
      table: day.table, status: day.status, provisional: needsReview || fasting.provisional,
      records: day.records || [], overlays: day.overlays || [],   // Hador 1 record ordinals the day is built from (the feed uses them for the non-biblical lections)
      commemorations: comms, fasting, readings, secondaryReadings, chants, chantLayout: layout,
      chantsRules: chantsDay.forDay({ easterOffset: day.easterOffset, weekday: day.weekday, mode: day.mode, fasting, commemorations: comms, readings: readings.map((r) => ({ book: r.book || (r.passage && r.passage.book) || '' })) }), hymns, canons, sharagnots: sharagnotsGroups(hymns), canon: canonObj,
      labels: day.labels || [], annotations: day.annotations || [], unresolved,
      provenance: { claims: (day.claims || []).map((c) => ({ rule: c.rule, status: c.status, kind: c.kind, records: c.records, pages: c.source && c.source.pages })), records: day.records, overlays: day.overlays, hador2Rows: day.hador2Rows.map((r) => r.id), easterRule: day.easterRule },
    };
  }
  return { resolveDay: resolve, parseCivilDate, rulebook: rb, MIN_YEAR, MAX_YEAR };
}
