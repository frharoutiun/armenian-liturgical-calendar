// F6: evidence-backed refinement of hymn links the section-first resolver left ambiguous or unlinked.
// Every decision is reversible: it only sets resolved/status/method/basis on the item (the verbatim rubric fields are never touched),
// keeps the old candidates as alternatives, and is switched off by REFINE.enabled = false. Nothing here is a silent guess:
// each link states its method, confidence and evidence.
import { armKey, normMode } from './hymns.mjs';

export const REFINE = { enabled: true };

// 1. reviewed overrides (data/calendar/hymn_overrides.json): a rubric opening that is a spelling variant of ONE printed hymn
export function applyOverrides(items, overrides, resolver) {
  let n = 0;
  if (!REFINE.enabled) return n;
  for (const it of items) {
    if (it.resolved || it.kind === 'direction') continue;
    const k = armKey(it.incipit), m = normMode(it.mode);
    const o = (overrides || []).find((x) => x.incipitKey === k && (x.mode === undefined || normMode(x.mode) === m));
    if (!o) continue;
    const h = resolver.hymnById.get(o.hymnId); if (!h) continue;
    const basis = `override ${o.id} (${o.match_method}): ${o.evidence}`;
    const old = it.candidates || [];
    it.resolved = { ...resolver.view(h), basis, confidence: o.confidence };
    it.status = 'linked_section'; it.basis = basis; it.confidence = o.confidence; it.needsReview = o.review_status !== 'accepted'; it.method = o.match_method;
    it.alternatives = old.slice(0, 3);
    it.candidates = (o.alternatives || []).map((id) => resolver.hymnById.get(id)).filter(Boolean).map((x) => resolver.view(x)).slice(0, 2);
    it.refine = { rule: 'override', id: o.id, review_status: o.review_status };
    n++;
  }
  return n;
}

const pageOf = (c) => (c.pagesAll && c.pagesAll[0]) || c.page;
const share = (a, b) => { let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };

// 2. R-SAME-PAGE: every hymn that shares the opening is printed on one scan page, so the PAGE is certain even though the hymn is not
export function samePage(items) {
  let n = 0;
  if (!REFINE.enabled) return n;
  for (const it of items) {
    if (it.status !== 'ambiguous' || !it.allCandidates || it.allCandidates.length < 2) continue;
    const pages = new Set(it.allCandidates.map(pageOf)); if (pages.size !== 1) continue;
    const key = armKey(it.incipit);
    const best = [...it.allCandidates].sort((a, b) => share(key, armKey(b.incipit)) - share(key, armKey(a.incipit)))[0];
    const modeOnly = !!it.modeOnly;
    const basis = modeOnly ? `R-SAME-PAGE (mode only): the rubric prints no opening; all ${it.allCandidates.length} hymns of the day's canon in this mode are printed on p${[...pages][0]}; the page is probable, the hymn within the page is not`
      : `R-SAME-PAGE: ${it.allCandidates.length} hymns share this opening and all are printed on p${[...pages][0]}; the page is certain, the hymn within the page is not (the closest wording is shown)`;
    it.alternatives = it.candidates; it.candidates = it.allCandidates.filter((c) => c.hymnId !== best.hymnId).slice(0, 2);
    it.resolved = { ...best, basis, confidence: modeOnly ? 0.6 : 0.8 };
    it.status = 'linked_section'; it.basis = basis; it.confidence = modeOnly ? 0.6 : 0.8; it.needsReview = modeOnly; it.method = 'ambiguous_same_page'; it.pageCertain = !modeOnly; it.hymnWithinPageAmbiguous = true;
    it.refine = { rule: 'same_page', page: [...pages][0], n: it.allCandidates.length };
    n++;
  }
  return n;
}

// 3. R-PRIMARY-CANON: the canon the day's own feast names holds exactly one of the candidates, the others are in canons the day merely touches
export function primaryCanon(items, canonObj) {
  let n = 0;
  if (!REFINE.enabled) return n;
  const prim = new Set(((canonObj && canonObj.canons) || []).filter((c) => c.role === 'primary').map((c) => c.canonId));
  if (!prim.size) return n;
  for (const it of items) {
    if (it.status !== 'ambiguous' || !it.allCandidates) continue;
    const inP = it.allCandidates.filter((c) => prim.has(c.sectionId)); const rest = it.allCandidates.filter((c) => !prim.has(c.sectionId));
    if (!inP.length || !rest.length || new Set(inP.map(pageOf)).size !== 1) continue;
    const key = armKey(it.incipit);
    const c = [...inP].sort((a, b) => share(key, armKey(b.incipit)) - share(key, armKey(a.incipit)))[0];
    const basis = `R-PRIMARY-CANON: ${it.allCandidates.length} hymns share this opening; ${inP.length === 1 ? 'exactly one is' : `${inP.length} are, all on p${pageOf(c)},`} in the canon the day's feast names («${String(c.sectionTitle || '').replace(/\s+/g, ' ').trim()}», p${c.sectionPage}), the others are in other canons${inP.length > 1 ? '; the page is certain, the hymn within the page is not' : ''}`;
    it.alternatives = it.candidates; it.candidates = rest.slice(0, 2);
    it.resolved = { ...c, basis, confidence: inP.length === 1 ? 0.75 : 0.7 };
    it.status = 'linked_section'; it.basis = basis; it.confidence = inP.length === 1 ? 0.75 : 0.7; it.needsReview = true; it.method = 'ambiguous_primary_canon'; if (inP.length > 1) it.hymnWithinPageAmbiguous = true;
    it.refine = { rule: 'primary_canon', n: it.allCandidates.length };
    n++;
  }
  return n;
}
