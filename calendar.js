// Calendar tab: type any date -> the day's commemorations, mode, fasting, readings and appointed hymns.
// The data comes from the calgen-based engine (engine/calendar.mjs, schema "liturgical-day/1.0"); this file is only the UI.
// Hooks for the other workstreams (all optional, see docs/CALENDAR_API.md):
//   window.LCalendarHooks.readingBody(reading, day) -> Promise<string|HTMLElement|null>   (English scripture text, Armenian text, audio)
//   window.LCalendarHooks.afterRender(day, rootElement)
import { refDisplay } from "./engine/chants-day.mjs";
import { GOSPEL_BOOKS, APOSTLE_BOOKS, posFor as placePos } from "./chant-placement.mjs";
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const hymnalRoot = $("hymnalRoot"), calendarRoot = $("calendarRoot");
const tabs = { hymnal: $("tabHymnal"), calendar: $("tabCalendar") };
let engine = null, enginePromise = null;

function showTab(name, push) {
  const cal = name === "calendar";
  hymnalRoot.hidden = cal;
  calendarRoot.hidden = !cal;
  Object.entries(tabs).forEach(([k, b]) => { b.classList.toggle("active", k === name); b.setAttribute("aria-pressed", k === name ? "true" : "false"); });
  const u = new URL(location.href);
  if (cal) u.searchParams.set("tab", "calendar"); else { u.searchParams.delete("tab"); u.searchParams.delete("date"); }
  if (push !== false) history.replaceState(null, "", u.pathname + u.search + u.hash);
  if (cal && !$("calResult").dataset.rendered) initialDay();
  if (push !== false) window.scrollTo(0, 0);
}
// Search is reachable from every page: the top-bar box opens the Hymnal and runs the existing corpus search.
function goSearch(q) {
  showTab("hymnal");
  const si = $("searchInput"), panel = $("searchPanel"), tg = $("searchToggle");
  if (panel && panel.hidden && tg) tg.click();
  if (!si) return;
  si.value = q || "";
  si.dispatchEvent(new Event("input", { bubbles: true }));
  si.scrollIntoView({ block: "center" });
  si.focus();
}
$("globalSearchForm").addEventListener("submit", (ev) => { ev.preventDefault(); goSearch($("globalSearch").value.trim()); });
document.addEventListener("click", (ev) => {
  const a = ev.target.closest && ev.target.closest("[data-goto]");
  if (!a) return;
  ev.preventDefault();
  if (a.getAttribute("data-goto") === "search") { window.scrollTo(0, 0); $("globalSearch").focus(); }
  else showTab(a.getAttribute("data-goto"));
});
window.LCSShowHymnal = () => showTab("hymnal");
tabs.hymnal.addEventListener("click", () => showTab("hymnal"));
tabs.calendar.addEventListener("click", () => showTab("calendar"));

function todayIso() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function addDays(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.getUTCFullYear().toString().padStart(4, "0") + "-" + String(t.getUTCMonth() + 1).padStart(2, "0") + "-" + String(t.getUTCDate()).padStart(2, "0");
}

async function getEngine() {
  if (engine) return engine;
  if (!enginePromise) {
    enginePromise = import("./engine/calendar.mjs").then((mod) => mod.createCalendar({
      baseUrl: new URL("engine/", location.href).href,
      dataUrl: new URL("data/calendar/", location.href).href,
    })).then((e) => (engine = e));
  }
  return enginePromise;
}

// L2: warnings are not chips any more. A "warn" chip becomes one small amber dot (tooltip = the text) and is recorded in `flags`,
// which the day's single status line lists with its explanation; plain chips are quiet metadata text.
let flags = [];
function dot(kind, text) { return `<span class="dot dot-${kind}" role="img" aria-label="${esc(text)}" title="${esc(text)}" tabindex="0"></span>`; }
// Findikyan (LS323 p.4): the eight tones are numbered 1-8 in the order ԱՁ ԱԿ ԲՁ ԲԿ ԳՁ ԳԿ ԴՁ ԴԿ.
const TONE_NO = { "ԱՁ": 1, "ԱԿ": 2, "ԲՁ": 3, "ԲԿ": 4, "ԳՁ": 5, "ԳԿ": 6, "ԴՁ": 7, "ԴԿ": 8 };
const modeLabel = (m) => (m ? "Mode " + m + (TONE_NO[m] ? " (Tone " + TONE_NO[m] + ")" : "") : "");
function chip(text, cls) {
  if (cls === "warn") { flags.push(String(text)); return dot("warn", text); }
  return `<span class="meta-t">${esc(text)}</span>`;
}

// ---- hymns -------------------------------------------------------------------------------------------
// Accepts the resolver's new shape (h.resolved = {hymnId, sectionId, sectionTitle, page, ...}, h.candidates) and the old one
// (h.links[] with pages[]). A hymn is shown with ONE scan page only when it is resolved; otherwise it is flagged for review
// and the possible matches are kept behind a toggle (never as equal page numbers).
const cleanTitle = (t) => String(t || "").replace(/\s*\n\s*/g, " ").trim();
function hymnView(h) {
  const r = h.resolved || null;
  const links = h.links || [];
  const first = (x) => (x && x.page != null ? x.page : x && x.pages && x.pages.length ? x.pages[0] : null);
  let chosen = null;
  if (r && first(r) != null) chosen = { hymnId: r.hymnId, sectionId: r.sectionId, sectionTitle: cleanTitle(r.sectionTitle), page: first(r), incipit: r.incipit, basis: r.basis, confidence: r.confidence };
  else if (!r && links.length >= 1 && /^linked/.test(h.status || "") && first(links[0]) != null) { const l = links[0]; chosen = { hymnId: l.hymnId, sectionId: l.sectionId, sectionTitle: cleanTitle(l.sectionTitle), page: first(l), incipit: l.incipit }; }
  const rawC = (h.candidates && h.candidates.length ? h.candidates : links) || [];
  const candidates = rawC.filter((c) => !chosen || c.hymnId !== chosen.hymnId).slice(0, 5).map((c) => ({ hymnId: c.hymnId, sectionTitle: cleanTitle(c.sectionTitle), incipit: c.incipit, page: first(c) }));
  const weak = chosen && (h.status === "linked_medium" || (chosen.confidence != null && chosen.confidence < 0.8));
  return { chosen, candidates, weak, review: !chosen };
}
function renderHymn(h, i) {
  const v = hymnView(h);
  const meta = `${h.type ? chip(h.type) : ""}${h.mode ? chip(modeLabel(h.mode)) : ""}`;
  let acts = "", badge = "";
  if (v.chosen) {
    acts += `<button type="button" class="cal-link cal-scan" data-page="${esc(v.chosen.page)}" title="Open this page of the Sharagnots scan">View scan &middot; p.${esc(v.chosen.page)}</button>`;
    if (v.chosen.hymnId) acts += ` <button type="button" class="cal-link" data-hymn-id="${esc(v.chosen.hymnId)}" data-page="${esc(v.chosen.page)}">Open hymn text</button>`;
    if (v.weak) badge = chip("check match", "warn");
  } else badge = chip("needs review", "warn");
  let cand = "";
  if (v.review) {
    cand = h.note && !v.candidates.length ? `<div class="cal-note">${esc(h.note)}</div>` : "";
    if (v.candidates.length) cand = `<details class="hy-cands"><summary>Possible matches (${v.candidates.length}), not a decision</summary><ul>` + v.candidates.map((c) => `<li><span class="script-original" lang="hy">${esc((c.incipit || "").slice(0, 70))}</span> ${c.page != null ? `<button type="button" class="cal-link" data-page="${esc(c.page)}">scan p.${esc(c.page)}</button>` : ""}${c.sectionTitle ? ` <span class="cal-note">${esc(c.sectionTitle)}</span>` : ""}</li>`).join("") + `</ul></details>`;
  }
  return `<li class="hy-row${v.review ? " hy-review" : ""}"><div class="hy-main"><span class="script-original hy-inc" lang="hy">${esc(h.incipit)}</span><span class="hy-meta">${meta}${badge}</span></div>
    ${acts ? `<div class="hy-acts">${acts}</div>` : ""}${cand}<div class="cal-hymn-ai" id="cal-hai-${i}"></div></li>`;
}
function renderHymnGroups(day) {
  const hymns = day.hymns || [];
  const secTitle = {};
  (day.sharagnots || []).forEach((s) => { if (s && s.sectionId) secTitle[s.sectionId] = cleanTitle(s.sectionTitle || s.title); });
  const groups = [], byKey = new Map();
  hymns.forEach((h, i) => {
    const v = hymnView(h);
    const key = v.chosen ? (v.chosen.sectionId || v.chosen.sectionTitle || "?") : "__review";
    if (!byKey.has(key)) { const g = { key, title: v.chosen ? (secTitle[v.chosen.sectionId] || v.chosen.sectionTitle || "Sharagnots") : "To be confirmed", review: !v.chosen, items: [] }; byKey.set(key, g); groups.push(g); }
    byKey.get(key).items.push(renderHymn(h, i));
  });
  groups.sort((a, b) => (a.review - b.review));
  return groups.map((g) => `<div class="hy-group${g.review ? " hy-group-review" : ""}"><h4 class="hy-group-title">${g.review ? esc(g.title) : '<span class="script-original" lang="hy">' + esc(g.title) + "</span>"}${g.review ? ' <span class="cal-note">The book names these hymns, but the Sharagnots page is not settled yet.</span>' : ""}</h4><ul class="cal-hymns">${g.items.join("")}</ul></div>`).join("");
}

// ---- chants (contract: output/site_build/W9_CHANTS_CONTRACT.md) -----------------------------------------------------------
// The engine attaches to each day.chants[i]: precedes_reading (index into day.readings), service_order, segments[] (full Armenian verse + KJV),
// review_status. When no full verse is matched only the printed opening appears, with a note.
const CHANT_KIND = { psalm: "Psalm", mesedi: "Mesedi (Մեսեդի)", meseti: "Mesedi (Մեսեդի)", alleluia: "Alleluia", halleluia: "Alleluia", prokeimenon: "Psalm" };
const pre = (c) => (c.precedes_reading != null ? c.precedes_reading : c.precedesReading != null ? c.precedesReading : c.precedes);
function chantsBefore(chants, i, reading, placed) {
  const keys = [reading && reading.citationKey, reading && reading.citationEn, reading && reading.id].filter(Boolean).map(String);
  const out = chants.filter((c) => { const p = pre(c); if (p == null || placed.has(c)) return false; const hit = typeof p === "number" ? p === i : typeof p === "object" ? (p.index === i || keys.includes(String(p.key))) : (String(p) === String(i) && /^\d+$/.test(String(p))) || keys.includes(String(p)); if (hit) placed.add(c); return hit; });
  return out.sort((x, y) => (x.service_order || 0) - (y.service_order || 0));
}
// Generic chants ("մարտիրոսաց ՚ի ձայնէն"): the verse is the Zhamagirk's generic entry for the category in the mode of the day (generic-chants.mjs).
let genericTable = null, genericMod = null, genericCtx = {}, CE = null;
async function ensureGeneric() {
  if (!CE) { try { CE = await import("./chants-english.mjs"); await CE.loadChantsEnglish(); } catch (e) { CE = null; /* the chants then show only what the layer carries */ } }
  if (genericTable) return;
  try { genericMod = await import("./generic-chants.mjs"); const r = await fetch("data/calendar/generic_chants.json"); genericTable = r.ok ? await r.json() : null; } catch (e) { /* the page then says the table could not be loaded */ }
}
const SEG_ROLE = { incipit: "", kc: "Connecting verse (կց.)", pokh: "Alternate (փոխ.)" };
// A verse is shown only when the incipit names ONE verse. Several candidates or none: the printed opening only, never a guessed verse.
function chantSourceLabel(sg) {
  const src = String(sg.armenian_source || "");
  if (/Ժամագիրք|Zhamagirk/i.test(src)) return "Sung wording: Zhamagirk";
  if (/Jashots/i.test(src)) return "Jashots wording (transcription, not yet proofread)";
  if (/Arak29/i.test(src)) return "1895 Bible text (Arak29)";
  return "";
}
function renderGenericSeg(sg, c) {
  const printed = `<div class="chant-hy chant-opening script-original" lang="hy">${esc(sg.incipit || (c && c.verbatim) || "")}</div>`;
  const res = genericMod && genericTable ? genericMod.resolveGeneric(sg.generic, Object.assign({}, genericCtx, { recordOrdinal: c && c.recordOrdinal }), genericTable) : null;
  if (!res) return `<div class="chant-seg chant-unsettled">${printed}<div class="cal-note">${chip("generic verse", "warn")} The verse is the Zhamagirk's generic entry for the category in the mode of the day; the table could not be loaded.</div></div>`;
  const inp = res.inputs;
  const why = `<details class="cal-other"><summary>Why this verse</summary><ul><li>Category: ${esc(inp.category || "not determined")}${inp.category ? " (" + esc(inp.category_basis) + (inp.category_confidence != null ? ", confidence " + esc(inp.category_confidence) : "") + ")" : ""}${(inp.category_alternatives || []).length ? "; alternatives: " + esc(inp.category_alternatives.join(", ")) : ""}</li><li>Commemoration carrying the chant: ${esc(inp.commemoration || "not identified")}</li><li>Mode of the day: ${esc(inp.mode || "not determined")}${inp.mode_basis ? " (" + esc(inp.mode_basis) + ")" : ""}</li></ul></details>`;
  if (res.status !== "resolved") return `<div class="chant-seg chant-unsettled">${printed}<div class="cal-note">${chip("generic verse (Zhamagirk)", "warn")} ${esc(res.why)}.</div>${why}</div>`;
  const ROLE = { alt: "Alternative verse (կամ.)", pokh: "Alternate (փոխ.)" };
  let h = `<div class="chant-seg">${printed}`;
  res.entries.forEach((e) => {
    h += `<div class="chant-gen-entry">${ROLE[e.role] ? `<div class="cal-note">${ROLE[e.role]}</div>` : ""}<div class="hy-en"><div class="hy-col"><div class="chant-hy script-original" lang="hy">${esc(e.armenian_full)}</div></div>`;
    const ge = CE ? Object.assign({}, CE.genericFor(e.gkey) || {}, e.english_ref_esv_lookup ? { esv_lookup: e.english_ref_esv_lookup } : {}) : null;
    if (ge && (ge.esv_lookup || ge.ai_translation || ge.kjv_text)) h += `<div class="en-col">${CE.englishHtml(ge, e)}</div></div>`;
    else h += e.english_full ? `<div class="en-col"><div class="chant-en">${esc(e.english_full)} <span class="cal-note">(KJV)</span></div></div></div>` : `<div class="en-col"><div class="cal-note">No sourced English for this verse yet.</div></div></div>`;
    const rdg = refDisplay(e.arak29_ref, e.english_ref_kjv);
    const refs = rdg && rdg.startsWith("Psalm") ? [rdg] : [e.arak29_ref && "Armenian numbering: " + e.arak29_ref, e.english_ref_kjv && "English numbering: " + e.english_ref_kjv].filter(Boolean);
    if (refs.length) h += `<div class="cal-note">${esc(refs.join(" · "))}</div>`;
    if (e.pointer_to) h += `<div class="cal-note">The Zhamagirk prints only the opening here and refers to the verse above (mode ${esc(e.pointer_to.mode)}).</div>`;
    h += `</div>`;
  });
  h += `<div class="cal-note">${esc(res.provenance)} ${res.review_status === "needs_review" ? chip("check: category inferred", "warn") : ""}</div>${why}</div>`;
  return h;
}
// A chant segment whose incipit the layer could not settle but the wider Bible search (pipeline/s131) found: shown with a "check" badge, never as certain.
function renderBridgeSeg(sg, c, ent) {
  const role = SEG_ROLE[sg.role] ? `<div class="cal-note">${esc(SEG_ROLE[sg.role])}</div>` : "";
  const one = (pe, label) => {
    const hy = pe.armenian_bridge_full || pe.incipit || "";
    const refs = [pe.armenian_ref && String(pe.armenian_ref).replace(/ \(Arak29[^)]*\)/, ""), pe.kjv_ref && "English numbering: " + pe.kjv_ref].filter(Boolean);
    const src = pe.rubric ? "printed direction (not a verse)" : pe.armenian_bridge_full ? (pe.armenian_source === "zhamagirk" ? "Zhamagirk sung wording" : "1895 Bible text (Arak29)") : pe.ai_translation ? "composed text (not a Bible verse)" : "printed opening";
    const chk = pe.rubric || (!pe.armenian_bridge_full && pe.ai_translation) ? "" : chip(/^K1:/.test(pe.basis || "") ? "check: opening identified from the sources" : "check: found by the wider search", "warn");
    return `<div class="chant-piece"><div class="hy-en"><div class="hy-col"><div class="chant-hy script-original" lang="hy">${esc(hy)}</div></div><div class="en-col">${CE.englishHtml(pe, null)}</div></div><div class="cal-note">${esc((label ? label + " · " : "") + src + (refs.length ? " · " + refs.join(" · ") : ""))} ${chk}</div></div>`;
  };
  if (ent.pieces) return `<div class="chant-seg">${role}<div class="cal-note">The Tonatsoyts lists several openings here; each was searched in the Bible.</div>${ent.pieces.map((pe) => one(pe, pe.incipit)).join("")}</div>`;
  return `<div class="chant-seg">${role}${one(ent, "")}${ent.note ? `<div class="cal-note">${esc(ent.note)}</div>` : ""}</div>`;
}
// A segment that is a printed direction or label (K1), not a verse: shown as such, with a labelled AI translation of the direction.
function renderRubricSeg(sg, ent) {
  const role = SEG_ROLE[sg.role] ? `<div class="cal-note">${esc(SEG_ROLE[sg.role])}</div>` : "";
  return `<div class="chant-seg">${role}<div class="hy-en"><div class="hy-col"><div class="chant-hy chant-opening script-original" lang="hy">${esc(sg.incipit || "")}</div></div><div class="en-col">${CE.englishHtml(ent, null)}</div></div><div class="cal-note">Printed direction, not a verse.${ent.note ? " " + esc(ent.note) : ""}</div></div>`;
}
// A segment whose opening no source reproduces (K1 reviewed it): says so, lists the nearest candidates as "not a decision".
function renderUnresolvedSeg(sg, ent) {
  const role = SEG_ROLE[sg.role] ? `<div class="cal-note">${esc(SEG_ROLE[sg.role])}</div>` : "";
  const alts = (ent.alternatives || []).filter(Boolean);
  return `<div class="chant-seg chant-unsettled">${role}<div class="chant-hy chant-opening script-original" lang="hy">${esc(sg.incipit || "")}</div><div class="cal-note">${chip("verse not identified", "warn")} ${esc(ent.explanation)}</div>${alts.length ? `<details class="cal-other"><summary>Nearest verses (not a decision)</summary><ul>${alts.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}</div>`;
}
function renderChantSeg(sg, c) {
  if (sg.status === "generic") return renderGenericSeg(sg, c);
  const si = c && c.segments ? c.segments.indexOf(sg) : -1;
  const ent = CE && c && si >= 0 ? CE.entryFor(c.layerKey, si, sg) : null;
  if (ent && ent.noise) return "";
  if (ent && ent.rubric && sg.status !== "matched") return renderRubricSeg(sg, ent);
  if (ent && ent.explanation) return renderUnresolvedSeg(sg, ent);
  if (ent && sg.status !== "matched" && (ent.pieces || ent.armenian_bridge_full || ent.ai_translation)) {
    if (ent.pieces || ent.armenian_bridge_full) return renderBridgeSeg(sg, c, ent);
  }
  const role = SEG_ROLE[sg.role] ? `<div class="cal-note">${esc(SEG_ROLE[sg.role])}</div>` : "";
  const opening = `<div class="chant-hy chant-opening script-original" lang="hy">${esc(sg.incipit || sg.armenian_full || "")}</div>`;
  if (sg.status === "ambiguous") {
    const alts = (sg.alternatives || []).filter(Boolean);
    return `<div class="chant-seg chant-unsettled">${role}${opening}<div class="cal-note">${chip("verse not settled", "warn")} Several verses begin like this, so the full verse is not shown.</div>${alts.length ? `<details class="cal-other"><summary>Possible verses (not a decision)</summary><ul>${alts.map((x) => `<li class="script-original" lang="hy">${esc(x)}</li>`).join("")}</ul></details>` : ""}</div>`;
  }
  if (sg.status !== "matched" || !sg.armenian_full) {
    return `<div class="chant-seg chant-unsettled">${role}${opening}<div class="cal-note">${chip("verse not yet matched", "warn")} Only the printed opening is shown.${sg.note ? " " + esc(sg.note) : ""}</div></div>`;
  }
  const rd = refDisplay(sg.armenian_ref, sg.english_ref_kjv);
  const refs = [rd && rd.startsWith("Psalm") ? rd : [sg.armenian_ref && String(sg.armenian_ref).replace(/ \(Arak29[^)]*\)/, ""), sg.english_ref_kjv && "English numbering: " + sg.english_ref_kjv].filter(Boolean).join(" · ")].filter(Boolean);
  const rv = sg.review_status === "needs_review" ? chip("check: " + (sg.note ? "numbering differs" : "pairing not confirmed"), "warn") : "";
  let h = `<div class="chant-seg">${role}`;
  h += `<div class="hy-en"><div class="hy-col"><div class="chant-hy script-original" lang="hy">${esc(sg.armenian_full).replace(/\n/g, "<br>")}</div></div>`;
  if (ent && (ent.esv_lookup || ent.ai_translation || ent.kjv_text)) h += `<div class="en-col">${CE.englishHtml(ent, sg)}</div></div>`;
  else if (sg.english_full) h += `<div class="en-col"><div class="chant-en">${esc(sg.english_full)} <span class="cal-note">(${esc(String(sg.english_source || "KJV").replace(/ as printed in Arak29.*$/, ""))})</span></div></div></div>`;
  else h += `<div class="en-col"><div class="cal-note">No sourced English for this verse yet.</div></div></div>`;
  const lab = chantSourceLabel(sg);
  h += `<div class="cal-note">${esc([lab].concat(refs).filter(Boolean).join(" · "))} ${rv}</div>`;
  if (sg.note) h += `<div class="cal-note">${esc(sg.note)}</div>`;
  if (sg.armenian_note) h += `<div class="cal-note">${esc(sg.armenian_note)}</div>`;
  if (sg.armenian_bible_differs && sg.armenian_bible_full) h += `<details class="cal-other"><summary>The 1895 Bible words this verse differently</summary><div class="script-original" lang="hy">${esc(sg.armenian_bible_full)}</div></details>`;
  return h + `</div>`;
}
// The Alleluia line a chant opens with (Fr. Arshen's Lectionary rule, see R1_CHANT_OPENINGS.md): its own line above the verse, Armenian in the
// Armenian column and English in the English column; kept apart from the sourced verse text. Nothing is shown when the rule does not apply.
function renderOpening(o) {
  if (!o || !o.applies || !(o.armenian_prefix || o.english_prefix)) return "";
  const unconf = o.review_status === "unconfirmed";
  const label = `Alleluia line (rule ${esc(o.rule_id || "")})${unconf ? " &middot; unconfirmed" : ""}`;
  const tip = esc([o.evidence, unconf ? "Unconfirmed: the rule is a rubric only for this kind of Psalm or Alleluia verse." : ""].filter(Boolean).join(" "));
  if (unconf) flags.push("Alleluia line (rule " + (o.rule_id || "") + ") is unconfirmed");
  return `<div class="hy-en chant-open" title="${tip}"><div class="hy-col"><div class="cal-note chant-open-label">${label}${o.evidence ? ` <details class="chant-open-ev"><summary>why</summary><span>${esc(o.evidence)}</span></details>` : ""}</div><div class="chant-prefix script-original" lang="hy">${esc(o.armenian_prefix || "")}</div></div><div class="en-col"><div class="chant-prefix chant-prefix-en">${esc(o.english_prefix || "")}</div></div></div>`;
}
function renderChant(c) {
  const kindKey = String(c.kind || "").toLowerCase();
  const review = c.review_status === "needs_review" ? chip("review: position or verse not confirmed", "warn") : "";
  const segs = (c.segments || []).filter((x) => x.status && x.status !== "empty");
  let h = `<div class="cal-chant"><div class="chant-head"><span class="chant-kind">${esc(CHANT_KIND[kindKey] || "Psalm")}</span>${c.psalm ? " " + chip("Psalm " + c.psalm + " (Armenian numbering)") : ""}${c.service ? ` <span class="cal-note">${esc(c.service_label || c.service)}</span>` : ""} ${review}</div>`;
  h += renderOpening(c.opening);
  const segHtml = segs.length ? segs.slice(0, 4).map((x) => renderChantSeg(x, c)).join("") : "";
  if (segHtml) h += segHtml;
  else if (segs.length) h += `<div class="chant-hy script-original" lang="hy">${esc(c.verbatim || c.incipit || "")}</div><div class="cal-note">Full verse not matched yet; only the printed opening is shown.</div>`;
  else if (c.armenian_full) h += renderChantSeg({ armenian_full: c.armenian_full, english_full: c.english_full, english_source: c.english_source, armenian_ref: (c.refs || [])[0] });
  else h += `<div class="chant-hy script-original" lang="hy">${esc(c.verbatim || c.incipit || "")}</div><div class="cal-note">Full verse not matched yet; only the printed opening is shown.</div>`;
  return h + `</div>`;
}

// ---- the day's whole canon (contract: output/site_build/H1_CANON_CONTRACT.md; shape assumed until it lands) -----------------
// H1 shape (day-canon/1.0): day.canon = { canons[], parts: [ { part, label, labelHy, status, note, needsReview, candidates[], hymns: [ { hymnId, incipit, mode, page, pagesAll, stanzaIds[] } ] } ], summary }
// Older/other shapes are also accepted: hymns[].stanzas = [ {id, text?} ].
// A stanza is displayed from the corpus by its stanza id (so a later switch of the stanza text keeps working); text carried in
// the record is only a fallback.
const firstPage = (x) => (x && x.page != null ? x.page : x && x.pages && x.pages.length ? x.pages[0] : null);
function canonView(day) {
  const cn = day.canon;
  if (!cn) return null;
  const rawParts = Array.isArray(cn) ? cn : (cn.parts || cn.sequence || cn.sections || []);
  const normSt = (s, hy) => (typeof s === "string" ? { id: s, mode: hy && hy.mode } : { id: s.id || s.stanzaId || s.a, text: s.text || s.armenian || s.reading, mode: s.mode || (hy && hy.mode), type: s.type, page: firstPage(s) });
  const parts = rawParts.map((p, n) => {
    const items = p.hymns || p.items || p.sections || p.stanzas || [];
    const hymns = []; let cur = null;
    items.forEach((it) => {
      const sts = it.stanzaIds || it.stanzas || it.verses;   // H1 (day-canon/1.0): stanzaIds; older/other shapes: stanzas[]
      if (Array.isArray(sts)) { hymns.push({ heading: it.heading || it.subpart || "", incipit: it.incipit || it.title || "", type: it.type || it.printedCategory, mode: it.mode, page: firstPage(it), pagesAll: it.pagesAll || it.pages, hymnId: it.hymnId, cues: it.cues || null, ode: it.ode || null, stanzas: sts.map((x) => normSt(x, it)) }); cur = null; }
      else if (!it.id && !it.stanzaId && !it.a && !it.text && (it.heading || it.title)) { cur = { heading: it.heading || it.title, page: firstPage(it), stanzas: [] }; hymns.push(cur); }
      else { if (!cur) { cur = { heading: "", stanzas: [] }; hymns.push(cur); } cur.stanzas.push(normSt(it)); }
    });
    const cands = (p.candidates || []).filter((c) => c && (c.page != null || c.startPage != null)).slice(0, 3);
    return { key: p.part || p.key || p.type || "p" + n, label: p.label_en || p.label || p.name || p.type || p.key || "Part " + (n + 1), labelHy: p.labelHy || p.label_hy || p.title_hy || p.title || "", page: firstPage(p) || (hymns.find((x) => x.page != null) || {}).page, hymns, status: p.status || "", reason: p.reason || "", note: p.note || "", needsReview: !!p.needsReview, cands };
  });
  return parts.length ? { parts, summary: cn.summary || null } : null;
}
// Small service tag per canon part (W11 map); the parts stay in canon order, the tags only say which service a part belongs to.
const SVC_TAG = { orhnutyun: "Night", harts: "Morning", gordzk: "Morning", metsatsutse: "Morning", voghormya: "Morning", der_hergnits: "Morning", mankunk: "Morning", jashoo: "Divine Liturgy", hampartsi: "Evening" };
const svcTag = (p) => SVC_TAG[p.key] ? `<span class="svc-tag svc-${esc(String(SVC_TAG[p.key]).toLowerCase().replace(/\s+/g, "-"))}" title="${p.key === "hampartsi" ? "Sung at the Evening service (Findikyan, Armenian Hymnography, p.40); its exact slot within the service is not stated" : "Service this part belongs to (Findikyan, Armenian Hymnography, p.39-40)"}">${esc(SVC_TAG[p.key])}</span>` : "";
// L2: the Sharagnots tab = a part rail (name, page, stanza count) and ONE open part at a time, Armenian | English side by side.
const nStanzas = (p) => p.hymns.reduce((n, hy) => n + hy.stanzas.length, 0);
const partSettled = (p) => p.hymns.length && p.status !== "missing" && p.status !== "not_applicable" && p.status !== "not_in_data";
function partFlag(p) {
  if (p.status === "missing") return chip("to be confirmed: this part is not located in the book for this day", "warn");
  if (p.status === "from_rubric") return chip("only the opening is named by the rubric", "warn");
  if (p.status === "not_in_data") return p.reason === "canon_has_none" ? chip("the book prints none for this canon (no cue line found on the scan images)") : chip("not sung on this weekday: no Divine Liturgy");
  if (p.needsReview) return chip("filled by a documented rule, needs review", "warn");
  return "";
}
function canonRail(cv, active) {
  return `<nav class="canon-rail" aria-label="Parts of the canon">` + cv.parts.map((p, n) => {
    const c = nStanzas(p);
    const sub = p.status === "not_applicable" ? "not today" : c ? [p.page != null ? "p." + p.page : "", c + (c === 1 ? " stanza" : " stanzas")].filter(Boolean).join(" · ") : p.status === "not_in_data" ? (p.reason === "canon_has_none" ? "none printed" : "not today") : "not located";
    return `<button type="button" class="rail-item${n === active ? " on" : ""}${c ? "" : " rail-off"}" data-part="${n}" aria-pressed="${n === active}"><span class="rail-name">${esc(p.label)}</span><span class="rail-sub">${esc(sub)}</span></button>`;
  }).join("") + `</nav>`;
}
// Y2: ode sub-heading of a generic Orhnutyun set (Findikyan, Armenian Hymnography LS323, pp.10-11, 22-25): the ten odes are sung on the ten canticles;
// the book prints the ode label (օրհ նայ զիհ ծան հաս գիշ եսա օրհ նեղ տրլ) in the margin only in the sets of pp.210-226.
function odeHead(o) {
  if (!o) return "";
  const how = o.basis === "printed" ? `label printed in the margin of p.${o.page} (read from the scan by AI, unreviewed)` : o.basis === "inferred_by_stanza_counts" ? "ode inferred from the order of the odes and the stanza counts" : "ode inferred from the printed labels around it";
  return `<div class="ode-head" title="${esc(how)}"><span class="ode-n">Ode ${esc(o.n)}</span> <span class="script-original" lang="hy">${esc(o.label)}</span> <span class="ode-ref">${esc(o.canticle)} &middot; ${esc(o.ref)}</span>${o.basis === "printed" ? "" : ` <span class="ode-inf">(inferred)</span>`}</div>`;
}
function renderCanonPart(p, n, active) {
  const settled = partSettled(p);
  let h = `<section class="canon-part" id="canon-part-${n}"${n === active ? "" : " hidden"}><header class="cp-head"><h4 class="cp-name">${esc(p.label)}${p.labelHy ? ` <span class="script-original cp-hy" lang="hy">${esc(p.labelHy)}</span>` : ""}</h4><div class="cp-meta">${svcTag(p)}${p.page != null && settled ? `<button type="button" class="cal-link cal-scan" data-page="${esc(p.page)}">View scan &middot; p.${esc(p.page)}</button>` : ""}${partFlag(p)}</div></header>`;
  if (!p.hymns.length && p.status !== "not_applicable" && p.status !== "not_in_data") h += `<p class="cal-note canon-note">Not located in the Sharagnots for this day.</p>`;
  if (p.note) h += `<p class="cal-note canon-note">${esc(p.note)}</p>`;
  if (p.cands.length) h += `<details class="hy-cands"><summary>Possible places in the book (${p.cands.length}), not a decision</summary><ul>` + p.cands.map((c) => `<li><span class="script-original" lang="hy">${esc(cleanTitle(c.title))}</span> <button type="button" class="cal-link" data-page="${esc(c.page != null ? c.page : c.startPage)}">scan p.${esc(c.page != null ? c.page : c.startPage)}</button></li>`).join("") + `</ul></details>`;
  p.hymns.forEach((hy) => {
    const pg = hy.page != null ? hy.page : (hy.stanzas.find((x) => x.page != null) || {}).page;
    const title = hy.heading || hy.incipit;
    h += `<div class="canon-hymn">${odeHead(hy.ode)}${title ? `<h5 class="canon-sub script-original" lang="hy">${esc(cleanTitle(title))}</h5>` : ""}<div class="hy-acts">${pg != null && pg !== p.page ? `<button type="button" class="cal-link cal-scan" data-page="${esc(pg)}"${hy.pagesAll && hy.pagesAll.length > 1 ? ` title="continues to p.${esc(hy.pagesAll[hy.pagesAll.length - 1])}"` : ""}>scan p.${esc(pg)}</button>` : ""}${hy.type ? chip(hy.type) : ""}${hy.mode ? chip("Mode " + hy.mode + (TONE_NO[hy.mode] ? " (Tone " + TONE_NO[hy.mode] + ")" : "")) : ""}</div>`;
    (hy.cues || []).forEach((c) => { h += `<p class="cal-note canon-cue">Printed cue at the end of the canon (p.${esc(c.page)}): <span class="script-original" lang="hy">${esc(c.labelHy)} ${esc(c.printed)}</span> ${chip("read from the scan by AI, unreviewed")}</p>`; });
    hy.stanzas.forEach((st) => { h += `<div class="canon-st" data-sid="${esc(st.id || "")}"><div class="canon-hy script-original" lang="hy">${esc(st.text || "")}</div><div class="canon-en"></div></div>`; });
    h += `</div>`;
  });
  return h + `</section>`;
}
function renderSharagnots(day, cv) {
  const first = cv.parts.findIndex(partSettled);
  const active = first < 0 ? 0 : first;
  return `<div class="shar-layout">${canonRail(cv, active)}<div class="shar-body">${cv.parts.map((p, n) => renderCanonPart(p, n, active)).join("")}</div></div>`;
}

let stanzaIndex = null;
function stanzaLookup() {
  const LCS = window.LCS, map = LCS && LCS.anchorMap, corpus = LCS && LCS.corpus && LCS.corpus();
  if (!map || !map.stanza || !corpus) return null;
  return (id) => {
    const m = map.stanza[id]; if (!m) return null;
    const sec = corpus[m[0]]; if (!sec) return null;
    let rem = m[2];
    for (const st of sec.stanzas) { if (rem < st.verses.length) return [st.verses[rem]]; rem -= st.verses.length; }
    return null;
  };
}
async function fillCanon(root) {
  const nodes = [...root.querySelectorAll(".canon-st[data-sid]")].filter((n) => n.getAttribute("data-sid"));
  if (!nodes.length || !window.LCS) return;
  try { await window.LCS.ready; } catch (e) { return; }
  const look = stanzaLookup();
  if (!look) return;
  let ai = {};
  try { const r = await fetch("data/ai-en.json"); if (r.ok) ai = (await r.json()).items || {}; } catch (e) { /* optional */ }
  const absorbed = (window.LCS.anchorMap && window.LCS.anchorMap.absorbed) || {};
  nodes.forEach((n) => {
    const id = n.getAttribute("data-sid");
    if (absorbed[id]) { n.remove(); return; }       // a stanza cut by a column / page break: shown once, with the verse that carries it
    const vs = look(id);
    if (!vs || !vs.length) return;
    const v = vs[0];
    if (v.text) {
      const hy = n.querySelector(".canon-hy"), full = vs.map((x) => x.text).join(" ");
      if (vs.length === 1 && v.x && v.x.n && full.length > v.x.n) {   // cue completed from the same hymn's refrain: the added words are shown lighter
        hy.innerHTML = `${esc(full.slice(0, full.length - v.x.n))}<span class="canon-exp" title="The print gives only a cue here (${esc(v.x.c)}); the refrain is completed from the same hymn (${esc(v.x.r)}, ${esc(v.x.k)} confidence)">${esc(full.slice(full.length - v.x.n))}</span>`;
      } else hy.textContent = full;
    }
    let en = "";
    const aiT = ai[id] && (typeof ai[id] === "string" ? ai[id] : ai[id].t);
    // ONE English per stanza (E1 decision): Krapar stanzas show the English published with the Krapar Sharagnots, labelled as the
    // machine translation it is; stanzas outside the Krapar corpus show our Claude translation. The other one is not shown.
    if (v.en && vs.every((x) => x.en)) en += `<div class="canon-en-src"><span class="ai-label ai-label-krapar" title="Machine translation published with the Krapar Sharagnots hymnal; not reviewed by a person">AI translation (Krapar Sharagnots)</span> ${esc(vs.map((x) => x.en).join(" ").trim())}</div>`;
    else if (aiT) en += `<div class="cal-ai"><span class="ai-label" title="Machine translation, not reviewed by a person">AI translation (Claude)</span> ${esc(aiT)}</div>`;
    n.querySelector(".canon-en").innerHTML = en;
  });
}

// ---- day page -----------------------------------------------------------------------------------------
// L2 structure: summary card (+ one expandable status line) -> three tabs: Readings | Sharagnots | Notes & sources.
// The chosen tab lives in ?view= (the hash belongs to the hymnal's deep links) and is remembered in localStorage.
const VIEWS = ["readings", "sharagnots", "notes"];
function savedView() {
  const q = new URL(location.href).searchParams.get("view");
  if (VIEWS.includes(q)) return q;
  try { const v = localStorage.getItem("lcsDayView"); if (VIEWS.includes(v)) return v; } catch (e) { /* storage unavailable */ }
  return "readings";
}
function setView(v, push) {
  if (!VIEWS.includes(v)) v = "readings";
  document.querySelectorAll(".day-panel").forEach((p) => { p.hidden = p.id !== "panel-" + v; });
  document.querySelectorAll(".day-tabs .dt").forEach((b) => { const on = b.getAttribute("data-view") === v; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
  try { localStorage.setItem("lcsDayView", v); } catch (e) { /* storage unavailable */ }
  if (push !== false) { const u = new URL(location.href); u.searchParams.set("view", v); history.replaceState(null, "", u.pathname + u.search + u.hash); }
}
// One status for a reading: green = Armenian and English verse numbers agree, amber = differs (English requested for the corrected range) or a check is open,
// red = numbering not confirmed, grey = compound citation (not compared).
function rdStatus(r) {
  const v = r.versification || {};
  const cite = r.citationEn || r.citationKey || "reading";
  if (v.compound) return { kind: "grey", text: "Compound citation: Armenian and English numbering not compared" };
  if (v.status === "differs") return { kind: "amber", text: "Armenian and English verse numbers differ; the English is requested for the corrected range" };
  if (v.status === "needs_review") return { kind: "red", text: "Numbering not confirmed: the English may not cover exactly the same verses" };
  if (r.needsPageCheck) return { kind: "amber", text: "The printed page of this reading still needs a check" };
  if (v.status === "match") return { kind: "green", text: "Armenian and English verse numbers agree" };
  return { kind: "grey", text: "Numbering not compared" };
}
const statusDot = (st, cite) => { if (st.kind === "amber" || st.kind === "red") flags.push(cite + ": " + st.text); return `<span class="dot dot-${st.kind}" role="img" aria-label="${esc(st.text)}" title="${esc(st.text)}" tabindex="0"></span>`; };
const LEGEND = [["green", "Checked: nothing open"], ["amber", "Provisional or needs a second look (hover or tap for the reason)"], ["red", "Not confirmed: shown as printed, may not be exact"], ["grey", "Not compared / no data"]];
const legendHtml = `<ul class="legend-list">${LEGEND.map(([k, t]) => `<li><span class="dot dot-${k}"></span> ${esc(t)}</li>`).join("")}</ul><p class="cal-note">Words such as &ldquo;provisional&rdquo;, &ldquo;composed name&rdquo; and &ldquo;AI translation&rdquo; mean: provisional = a calendar rule not yet demonstrated from the books; composed name = an English name made up here, not a published one; AI translation = machine translation nobody has reviewed.</p>`;


// ---- chants by BOOK RULE (J2): the Zhamagirk tables / rubrics (engine/chants-day.mjs; rules in RULES_FROM_BOOKS.md). Everything is read, not sung.
const RULE_SLOT = { psalm: "Psalm", mesedi: "Mesedi (Մեսեդի)", alleluia: "Alleluia" };
const RULE_STATUS = { verified: "checked against the Jashots and the Tonatsoyts", inferred: "inferred from the book; not checked against another source", per_zhamagirk_table: "printed in the Zhamagirk table; whether it is used on this day is not stated" };
function renderRuleVerse(v) {
  const ref = v.ref_display || refDisplay(v.ref_arm, v.ref_en);   // 'Psalm 64:2 [65:1]': Armenian number first, RSV/NRSV number in brackets
  const en = v.english ? `<div class="en-col"><div class="chant-en">${esc(v.english)} <span class="cal-note">(${esc(v.english_label || "")}${ref ? " · " + esc(ref) : ""})</span></div></div>` : `<div class="en-col"><div class="cal-note">${esc(ref || "")}${v.esv_lookup ? " (ESV text is looked up by reference)" : ""}</div></div>`;
  const fnote = v.english && v.footnote ? `<div class="en-col"><div class="cal-note chant-footnote"><small>${esc(v.footnote)}</small></div></div>` : "";   // owner-approved alteration of the NRSVCE text
  const lab = v.label ? `<div class="chant-role" aria-hidden="false">${esc(v.label)}</div>` : "";   // Meseti: Response (gtsort) / Verse (pokh)
  return `${lab}<div class="hy-en"><div class="hy-col"><div class="chant-hy chant-hy-secondary script-original" lang="hy">${esc(v.armenian || "")}</div></div>${en}</div>${fnote ? `<div class="hy-en"><div class="hy-col"></div>${fnote}</div>` : ""}`;
}
function renderRuleItem(it) {
  const head = `<div class="chant-head"><span class="chant-kind">${esc(RULE_SLOT[it.slot] || it.slot)}</span> ${chip(it.rule)}${it.status !== "verified" ? " " + chip(it.status === "inferred" ? "inferred" : "per Zhamagirk table", "warn") : ""}</div>`;
  const pre = it.prefix ? `<div class="hy-en chant-open"><div class="hy-col"><div class="chant-hy script-original" lang="hy">${esc(it.prefix.armenian)}</div></div><div class="en-col"><div class="chant-en">${esc(it.prefix.english)}</div></div></div>` : "";
  const verses = (it.verses || []).map(renderRuleVerse).join("");
  const after = it.after ? `<div class="hy-en chant-open"><div class="hy-col"><div class="chant-hy script-original" lang="hy">${esc(it.after.armenian)}</div></div><div class="en-col"><div class="chant-en">${esc(it.after.english)}</div></div></div><div class="cal-note">Read after each verse (the Zhamagirk: «Եւ ամէն փոխի վերջն երեք ալէլուիա ասա»).</div>` : "";
  const alt = (it.alternates || []).length ? `<details class="cal-other"><summary>Alternative verse(s) the book allows</summary>${it.alternates.map(renderRuleVerse).join("")}</details>` : "";
  // owner 2026-11-29: after a Meseti Response + Verse the whole psalm is read. The public site stores no NRSVCE text, so it shows the reference only unless the data carries the verses (the feed does).
  const fpv = it.full_psalm ? (it.full_psalm.verses || []) : [];
  const fullPs = it.full_psalm ? `<details class="cal-other" data-full-psalm="${esc(String(it.full_psalm.psalm_arm))}"><summary>${esc(it.full_psalm.label || "Verses")}</summary>${fpv.length ? fpv.map((x) => `<div class="chant-en"><sup class="cal-note">${esc(String(x.n))}</sup> ${esc(x.english)}${x.footnote ? ` <small class="cal-note chant-footnote">${esc(x.footnote)}</small>` : ""}</div>`).join("") + `<div class="cal-note chant-cite">${esc(fpv[0].english_label || "")} · ${esc(it.full_psalm.ref_display)}</div>` : `${it.full_psalm.start_armenian ? `<div class="chant-hy chant-hy-secondary script-original" lang="hy">${esc(it.full_psalm.start_armenian)}</div>` : ""}<div class="cal-note">The psalm is read from this verse to its end: ${esc(it.full_psalm.ref_display)}. The text is not stored on this site; read it by reference.</div>`}</details>` : "";
  const why = `<details class="cal-other"><summary>Why this ${esc(RULE_SLOT[it.slot] || "Psalm")}</summary><ul><li>${esc(it.basis)}</li><li>Status: ${esc(RULE_STATUS[it.status] || it.status)}</li>${it.in_place_of_psalm ? "<li>Fast days have no first reading, so the Meseti stands where the psalm would be, before the Epistle.</li>" : ""}<li>Rule ${esc(it.rule)}; everything is read, not sung.</li></ul></details>`;
  return `<div class="cal-chant cal-chant-rule" data-slot="${esc(it.slot)}">${head}${pre}${verses}${fullPs}${after}${alt}${why}</div>`;
}
const chantLabel = (h) => { const k = [["psalm", "Psalm"], ["mesedi", "Mesedi"], ["alleluia", "Alleluia"]].filter(([x]) => h.includes('data-slot="' + x + '"')).map(([, t]) => t); return k.length ? k.join(" + ") + " first" : "Psalm first"; };
function renderDay(day) {
  if (day.error) return `<div class="empty-state">${esc(day.error)}</div>`;
  flags = [];
  const comms = [], seen = new Set();
  (day.commemorations || []).forEach((c) => { const k = [c.armenian || c.bookHeadingArmenian, c.english, c.role].join("|"); if (!seen.has(k)) { seen.add(k); comms.push(c); } });
  const readings = day.readings || [];
  const hymns = day.hymns || [];
  window.LCCurrentDay = day;   // read by day-extras.js (Listen: the Psalm / Meseti / Alleluia before each reading)
  genericCtx = { mode: day.mode && day.mode.armenian, weekday: day.weekday, fasting: day.fasting, commemorations: comms.map((c) => c.armenian || c.bookHeadingArmenian).filter(Boolean) };
  if (day.provisional) flags.push("Some calendar rules for this day are provisional");

  // Readings (Jashots), with the chants (psalm / mesedi / alleluia) interleaved before the reading each precedes
  const ruleItems = (day.chantsRules && day.chantsRules.items) || [];
  const ruleSlots = new Set(ruleItems.map((x) => x.slot));
  const chants = (day.chants || []).filter((c) => !(ruleSlots.has(String(c.kind || "").toLowerCase()) && (c.group === "jashoo" || !c.group)));   // a book rule replaces the Tonatsoyts-named chant of the same slot in the Jashoo
  const placed = new Set();
  const rulePlaced = new Set();
  let readingsHtml = "", hasJashoo = false;
  if (readings.length) {
    const idx = readings.map((r, i) => i);
    const main = idx.filter((i) => readings[i].service && readings[i].service.class === "jashoo");
    hasJashoo = main.length > 0;
    const rest = idx.filter((i) => main.indexOf(i) < 0);
    const lead = main.length ? main : idx;
    const rdItem = (r, i, open, chantHtml) => {
      const cite = r.citationEn || r.citationKey || "";
      const st = rdStatus(r);
      const svcWarn = r.service && r.service.label && !r.service.confident ? " (service unconfirmed)" : "";
      return `<details class="cal-reading" data-ri="${i}"${open ? " open" : ""}><summary><span class="rd-dot">${statusDot(st, cite)}</span><strong class="rd-cite">${esc(cite)}</strong><span class="rd-hy script-original" lang="hy">${esc(r.verbatimArmenian || "")}</span>${chantHtml ? `<span class="meta-t rd-chant-tag">${esc(chantLabel(chantHtml))}</span>` : ""}${r.service && r.service.label ? `<span class="meta-t rd-svc">${esc(r.service.label + svcWarn)}</span>` : ""}</summary><div class="cal-reading-body">${chantHtml ? `<div class="rd-chants">${chantHtml}</div>` : ""}<div class="rd-text" id="cal-rb-${i}"><p class="cal-note">Loading&hellip;</p></div></div></details>`;
    };
    // book-rule chant positions within the main (Jashoo) list (review RB): psalm before the first reading; Meseti before the first apostolic reading that is not Acts (after Acts when Acts is the only one);
    // alleluia before the first Gospel that follows an apostolic reading, else the last Gospel. At one position: rule psalm, Tonatsoyts psalm, rule Meseti, other Tonatsoyts chants, rule alleluia.
    const posFor = (list) => placePos(readings, list);
    const pos = posFor(lead);
    const ruleAt = (list, n, slot) => list !== lead ? "" : ruleItems.filter((it) => it.slot === slot && !rulePlaced.has(slot) && pos[slot] === n).map((it) => { rulePlaced.add(slot); return renderRuleItem(it); }).join("");
    const sequence = (list, openFirst) => list.map((i, n) => {
      const olds = chantsBefore(chants, i, readings[i], placed), oldPsalm = olds.filter((c) => String(c.kind || "").toLowerCase() === "psalm"), oldRest = olds.filter((c) => String(c.kind || "").toLowerCase() !== "psalm");
      const chantHtml = ruleAt(list, n, "psalm") + oldPsalm.map(renderChant).join("") + ruleAt(list, n, "mesedi") + oldRest.map(renderChant).join("") + ruleAt(list, n, "alleluia");   // chants open the body of the reading they precede
      return rdItem(readings[i], i, n < openFirst, chantHtml);
    }).join("");
    if (main.length) readingsHtml += `<p class="cal-note">Readings of the Divine Liturgy (Jashoo), in service order</p>`;
    readingsHtml += `<div class="cal-readings">` + sequence(lead, 1) + `</div>`;
    if (rest.length && main.length) readingsHtml += `<details class="cal-other"><summary>Other services (${rest.length} reading${rest.length > 1 ? "s" : ""})</summary><div class="cal-readings">` + sequence(rest, 0) + `</div></details>`;
  } else readingsHtml += `<div class="empty-state">No readings are appointed, or none could be resolved, for this day.</div>`;
  const looseRules = ruleItems.filter((it) => !rulePlaced.has(it.slot));
  if (looseRules.length) readingsHtml += `<details class="cal-other"><summary>Psalm, Mesedi and Alleluia by book rule, not tied to a reading (${looseRules.length})</summary><div class="cal-chantlist">` + looseRules.map(renderRuleItem).join("") + `</div></details>`;
  const footnotes = ruleItems.filter((it) => it.footnote);
  const loose = chants.filter((c) => !placed.has(c));
  if (loose.length) readingsHtml += `<details class="cal-other"><summary>Psalm, Mesedi and Alleluia not tied to a reading (${loose.length})</summary><div class="cal-chantlist">` + loose.map(renderChant).join("") + `</div></details>`;

  const canon = canonView(day);
  const dominical = /^sun/i.test(day.weekday || "");
  const nLocated = canon ? canon.parts.filter(partSettled).length : 0;
  const nSt = canon ? canon.parts.reduce((n, p) => n + nStanzas(p), 0) : 0;
  let pRead = `<p class="panel-sub">Jashots &middot; ${readings.length} reading${readings.length === 1 ? "" : "s"}${chants.length || ruleItems.length ? ", " + (chants.length + ruleItems.length) + " Psalm, Mesedi and Alleluia item" + (chants.length + ruleItems.length === 1 ? "" : "s") : ""}</p>`;
  if (hasJashoo && !dominical) pRead += `<p class="cal-note">These readings (Jashoo) are appointed for the day. On an ordinary weekday there is no Divine Liturgy; on a feast day it is celebrated. ${chip("The Divine Liturgy is unconfirmed for this day", "warn")}</p>`;
  if (readings.length) pRead += `<div class="cal-listall"><button type="button" class="plain-link cal-listall-btn">Listen to all readings &rarr;</button></div>`;
  pRead += readingsHtml;
  const ruleFoot = (day.chantsRules ? [] : []).concat((day.chants || []).filter((c) => ruleSlots.has(String(c.kind || "").toLowerCase()) && (c.group === "jashoo" || !c.group)));
  if (ruleFoot.length) pRead += `<p class="cal-note">The Tonatsoyts lists: ${ruleFoot.map((c) => esc(c.verbatim || c.incipit || "")).join("; ")}.</p>`;
  pRead += `<details class="sources" id="src-readings"><summary>Sources and licences for these readings</summary><div class="src-body"><p>Armenian text: Armenian Bible, 1895 Constantinople edition (Armenian Bible Society 1997 reprint), plain verse text from Arak29 (arak29.org). The Jashots printed-page transcription is a second layer and may differ from the Bible text.</p><p>English: the ESV, loaded live from the ACHR website (achrct.org) under the church's Crossway licence, not stored on this site; Apocrypha from the NRSVCE; verses beside the Psalm, Mesedi and Alleluia are the King James Version (public domain).</p><div id="src-esv"></div><p>Audio: each reading is introduced by a short AI-generated spoken introduction (ElevenLabs; it never speaks chapter and verse), followed by the human-read ESV audio from Crossway (esv.org). Apocrypha passages are AI-generated speech. This follows the church's own site (achrct.org).</p></div></details>`;

  let pShar = `<p class="panel-sub">${canon ? `${nLocated} of ${canon.parts.length} parts located &middot; ${nSt} stanza${nSt === 1 ? "" : "s"}` : `${hymns.length} hymn${hymns.length === 1 ? "" : "s"} named`}</p>`;
  if (canon) {
    pShar += renderSharagnots(day, canon);
    if (hymns.length) pShar += `<details class="cal-other"><summary>Hymns named in the Tonatsoyts (${hymns.length})</summary><div class="cal-readings">${renderHymnGroups(day)}</div></details>`;
  } else {
    if (hymns.length) {
      if (hymns.filter((x) => hymnView(x).review).length) pShar += `<p class="cal-note">${hymns.length - hymns.filter((x) => hymnView(x).review).length} of ${hymns.length} hymns have a settled Sharagnots page; the rest need review.</p>`;
      pShar += renderHymnGroups(day);
    } else pShar += `<div class="empty-state">The book names no hymns for this day.</div>`;
    if ((day.canons || []).length) {
      pShar += `<h4 class="hy-group-title">Canons named by the book</h4><ul class="cal-canons">` + day.canons.map((c) => `<li><span class="script-original" lang="hy">${esc(c.canonTitle || "")}</span> ${c.mapped ? "" : chip("This canon is not mapped to a Sharagnots section", "warn")}
        ${(c.sections || []).slice(0, 1).map((s) => `<button type="button" class="cal-link" data-page="${esc((s.pages && s.pages[0]) || "")}">scan p.${esc((s.pages && s.pages[0]) || "?")}</button>`).join(" ")}</li>`).join("") + `</ul>`;
    }
  }
  pShar += `<details class="sources" id="src-sharagnots"><summary>Sources and licences for these hymns</summary><div class="src-body"><p>Krapar sections: the Sharagnots of the Armenian Church in the corrected-spelling form of the Krapar Sharagnots corpus, with the English that was published with it (frharoutiun.github.io/Armenian-Church-Tools/sharagan/). That English is machine-generated too, so it is labelled <span class="ai-label ai-label-krapar">AI translation (Krapar Sharagnots)</span>.</p><p>Scan-supplement sections: the Unicode edition of the Sharagnots prepared by Fr Ghevond Ajemian, checked against the 1888 Etchmiadzin print; every hymn has a button that opens its scan page, which is the source of truth. A printed cue completed from the same hymn's refrain is shown in a lighter tone.</p><p>Every stanza shows one English. Krapar stanzas show the Krapar Sharagnots English; scan-supplement stanzas show <span class="ai-label">AI translation (Claude)</span>. Both are machine translations that nobody has reviewed. (Chosen after a comparison of the two on the same stanzas: see docs/DATA.md.)</p></div></details>`;

  let pNotes = "";
  if ((day.unresolved || []).length) pNotes += `<details class="cal-unresolved" open><summary>Unresolved or provisional (${day.unresolved.length})</summary><ul>` + day.unresolved.map((u) => `<li><strong>${esc(u.field)}</strong>: ${esc(u.reason)}</li>`).join("") + `</ul></details>`;
  pNotes += `<h4 class="notes-h">What the signs mean</h4>${legendHtml}`;
  pNotes += `<p class="cal-foot">Computed by the calgen rules from the Tonatsoyts. Schema ${esc(day.schema || "")}. Names marked &ldquo;composed&rdquo; are not published names. Translations marked AI are machine translations that no person has reviewed.</p>`;

  // header: names, mode, fasting, and ONE status line
  let h = `<article class="cal-day" data-date="${esc(day.date)}">`;
  h += `<header class="day-head"><div class="day-date">${esc(day.weekday || "")} &middot; ${esc(day.date)}
    <button type="button" class="cal-link" id="calShare">Copy link to this day</button></div>`;
  comms.forEach((c) => {
    h += `<div class="cal-comm"><div class="day-title script-original" lang="hy">${esc(c.armenian || c.bookHeadingArmenian || "")}</div>`;
    if (c.english) h += `<div class="day-title-en">${esc(c.english)}${c.englishStatus && c.englishStatus !== "sourced" ? " " + chip("The English name is composed here, not a published name", "warn") : ""}</div>`;
    h += `</div>`;
  });
  if (!comms.length) h += `<div class="empty-state">No commemoration could be derived for this day.</div>`;
  const facts = [];
  if (day.mode) facts.push(day.mode.armenian ? modeLabel(day.mode.armenian) : "Mode " + day.mode.number);
  if (day.fasting) facts.push("Fasting: " + day.fasting.label + (day.fasting.name ? " (" + day.fasting.name + ")" : ""));
  if (day.easter) facts.push("Easter " + day.easter);
  h += `<div class="cal-facts">${facts.map(esc).join(" &middot; ")}</div>`;
  const groups = new Map(); flags.forEach((f) => groups.set(f, (groups.get(f) || 0) + 1));
  if (day.fasting && day.fasting.provisional) groups.set("Fasting status is provisional", 1);
  const nFlag = [...groups.values()].reduce((a, b) => a + b, 0);
  h += `<div class="status-row"><details class="status-line${nFlag ? " has-flags" : ""}"><summary>${nFlag ? `<span class="dot dot-amber"></span> ${nFlag} item${nFlag === 1 ? "" : "s"} to double-check on this day` : `<span class="dot dot-green"></span> Nothing flagged for this day`}</summary>${nFlag ? `<ul>${[...groups].map(([t, n]) => `<li>${esc(t)}${n > 1 ? " &times;" + n : ""}</li>`).join("")}</ul>` : ""}</details>
    <span class="legend-wrap"><button type="button" class="legend-btn" aria-expanded="false" aria-label="What do the signs mean?">?</button><div class="legend-pop" hidden>${legendHtml}</div></span></div>`;
  h += `</header>`;
  const view = savedView();
  const tab = (k, label, n) => `<button type="button" role="tab" class="dt dt-${k}${view === k ? " on" : ""}" id="tab-${k}" data-view="${k}" aria-selected="${view === k}">${label}${n ? ` <span class="dt-n">${n}</span>` : ""}</button>`;
  h += `<div class="day-tabs" role="tablist" aria-label="Sections of the day">${tab("readings", "Readings", readings.length + chants.length)}${tab("sharagnots", "Sharagnots", canon ? canon.parts.length : hymns.length)}${tab("notes", "Notes<span class=\"dt-long\"> &amp; sources</span>", (day.unresolved || []).length)}</div>`;
  h += `<section class="day-panel panel-readings" id="panel-readings" role="tabpanel"${view === "readings" ? "" : " hidden"}>${pRead}</section>`;
  h += `<section class="day-panel panel-sharagnots" id="panel-sharagnots" role="tabpanel"${view === "sharagnots" ? "" : " hidden"}><span id="sec-hymns"></span>${pShar}</section>`;
  h += `<section class="day-panel panel-notes" id="sec-notes" role="tabpanel"${view === "notes" ? "" : " hidden"}><span id="panel-notes"></span>${pNotes}</section></article>`;
  return h;
}

// Round 4: the engine emits one reading per linked Jashots/Tonatsoyts record, so the same passage printed in several records of one service shows as several cards
// (Pentecost 2027: Acts 2:1-21 three times). Keep the first card per (passage, service class, service label) and re-point the Psalm/Meseti/Alleluia indexes (day.chants[].precedes_reading).
function dedupeDayReadings(day) {
  const rs = day && day.readings; if (!Array.isArray(rs) || rs.length < 2) return;
  const seen = new Map(), keep = [], map = [];
  rs.forEach((r, i) => {
    const k = [r.citationKey || r.citationEn || "", r.service && r.service.class || "", r.service && r.service.label || ""].join("|");
    if (r.citationKey || r.citationEn) { if (seen.has(k)) { map[i] = seen.get(k); return; } seen.set(k, keep.length); }
    map[i] = keep.length; keep.push(r);
  });
  if (keep.length === rs.length) return;
  (day.chants || []).forEach((c) => {
    for (const f of ["precedes_reading", "precedesReading"]) { const p = c[f]; if (typeof p === "number" && map[p] != null) c[f] = map[p]; else if (p && typeof p === "object" && typeof p.index === "number" && map[p.index] != null) c[f] = Object.assign({}, p, { index: map[p.index] }); }
  });
  day.readingsDeduped = rs.length - keep.length; day.readings = keep;
}
// Round 4/5: revealable 'Why this Psalm / Meseti / Alleluia' notes from the fringe-case register (site only; data/review/fringe_cases.json; never in the feed).
let fringeData = null;
async function loadFringe() { if (fringeData) return fringeData; try { const r = await fetch("data/review/fringe_cases.json"); fringeData = r.ok ? (await r.json()).entries || [] : []; } catch (e) { fringeData = []; } return fringeData; }
function fringeMatch(e, day, slot, rule, el) {
  const m = e.match || {}; if (!m.slots || !m.slots.includes(slot)) return false;
  const date = day.date || "", md = date.slice(5), wd = String(day.weekday || "").slice(0, 3).toLowerCase();
  const anyDay = m.dates || m.easter_offsets || m.month_days;
  if (anyDay && !((m.dates || []).includes(date) || (m.easter_offsets || []).includes(day.easterOffset) || (m.month_days || []).includes(md))) return false;
  if (m.weekdays && !m.weekdays.some((w) => w.slice(0, 3).toLowerCase() === wd)) return false;
  const ids = (m.rule_ids || []).filter((x) => !["wording", "mode", "readings"].includes(x));
  if (ids.length && !ids.includes(rule)) return false;
  if ((m.rule_ids || []).includes("wording") && !el.querySelector(".chant-footnote")) return false;
  if (!anyDay && !m.weekdays && !ids.length && !(m.rule_ids || []).includes("wording")) return false;
  return true;
}
async function decorateFringe(out, day) {
  const list = await loadFringe(); if (!list.length || !out) return;
  const rules = (day.chantsRules && day.chantsRules.items) || [];
  out.querySelectorAll(".cal-chant").forEach((el) => {
    const slot = el.getAttribute("data-slot") || String((el.querySelector(".chant-kind") || {}).textContent || "").toLowerCase().replace(/\s*\(.*$/, "").trim();
    if (!["psalm", "mesedi", "alleluia"].includes(slot) || el.querySelector(".fringe-note")) return;
    const rule = (rules.find((r) => r.slot === slot) || {}).rule || "";
    const hits = list.filter((e) => fringeMatch(e, day, slot, rule, el)); if (!hits.length) return;
    const label = slot === "mesedi" ? "Mesedi" : slot === "alleluia" ? "Alleluia" : "Psalm";
    const body = hits.map((e) => `<p><strong>${esc(e.title)}</strong> ${esc(e.why)} <a href="review/fringe-cases.html#${encodeURIComponent(e.id)}" target="_blank" rel="noopener">Sources and decision</a></p>`).join("");
    const d = document.createElement("details"); d.className = "fringe-note";
    d.innerHTML = `<summary title="Why this ${label}" aria-label="Why this ${label}">&#9432;</summary><div class="fringe-body">${body}</div>`;
    const head = el.querySelector(".chant-head"); (head || el).appendChild(d);
  });
}
let curDay = null;
window.LCalendarUI = { renderDay, fillCanon };  // exposed for tests and the other pages
function loadReading(i) {
  const hooks = window.LCalendarHooks || {};
  const slot = document.getElementById("cal-rb-" + i);
  if (!slot || slot.dataset.loaded || !hooks.readingBody || !curDay) return;
  slot.dataset.loaded = "1";
  Promise.resolve().then(() => hooks.readingBody(curDay.readings[i], curDay)).then((body) => {
    slot.innerHTML = "";
    if (body) { if (typeof body === "string") slot.innerHTML = body; else slot.appendChild(body); }
    const kind = body && body.getAttribute && body.getAttribute("data-vers-kind");
    const d = slot.closest("details.cal-reading"), dt = d && d.querySelector(".rd-dot .dot");
    if (kind && dt) { const TXT = { green: "Armenian and English verse numbers agree", amber: "Armenian and English verse numbers differ; the English is requested for the corrected range", red: "Numbering not confirmed: the English may not cover exactly the same verses", grey: "Numbering not compared" }; dt.className = "dot dot-" + kind; dt.title = TXT[kind]; dt.setAttribute("aria-label", TXT[kind]); }
  }).catch(() => { slot.innerHTML = '<span class="cal-note">Reading text unavailable.</span>'; });
}

async function showDay(input, push) {
  const out = $("calResult");
  out.dataset.rendered = "1";
  out.innerHTML = '<div class="empty-state">Computing&hellip;</div>';
  let eng;
  try { eng = await getEngine(); }
  catch (e) {
    out.innerHTML = '<div class="empty-state">The calendar engine could not be loaded (' + esc(e && e.message ? e.message : e) + "). The Hymnal still works.</div>";
    return;
  }
  const day = eng.resolveDay(input);
  dedupeDayReadings(day);
  curDay = day;
  await ensureGeneric();
  out.innerHTML = renderDay(day);
  decorateFringe(out, day);
  if (day.civil && day.date) {
    $("calDate").value = day.date; $("calDateText").value = day.date;
    if (push !== false) { const u = new URL(location.href); u.searchParams.set("tab", "calendar"); u.searchParams.set("date", day.date); history.replaceState(null, "", u.pathname + u.search + u.hash); }
  }
  const hooks = window.LCalendarHooks || {};
  out.querySelectorAll("details.cal-reading").forEach((d) => {
    const i = +d.getAttribute("data-ri");
    if (d.open) loadReading(i);
    d.addEventListener("toggle", () => { if (d.open) loadReading(i); });
  });
  if (hooks.hymnExtra) {
    (day.hymns || []).forEach(async (h, i) => {
      const slot = document.getElementById("cal-hai-" + i);
      try { const html = await hooks.hymnExtra(h); if (slot && html) slot.innerHTML = html; } catch (e) { /* optional */ }
    });
  }
  fillCanon(out);
  if (CE) CE.hydrate(out);
  out.querySelectorAll(".day-tabs .dt").forEach((b) => b.addEventListener("click", () => { setView(b.getAttribute("data-view")); window.scrollTo({ top: Math.max(0, out.getBoundingClientRect().top + window.scrollY - 70) }); }));
  out.querySelectorAll(".rail-item").forEach((b) => b.addEventListener("click", () => {
    const n = b.getAttribute("data-part");
    out.querySelectorAll(".canon-part").forEach((p) => { p.hidden = p.id !== "canon-part-" + n; });
    out.querySelectorAll(".rail-item").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on ? "true" : "false"); });
    const top = out.querySelector(".shar-body"); if (top && window.innerWidth < 900) top.scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  const lb = out.querySelector(".legend-btn"), lp = out.querySelector(".legend-pop");
  if (lb && lp) lb.addEventListener("click", () => { lp.hidden = !lp.hidden; lb.setAttribute("aria-expanded", lp.hidden ? "false" : "true"); });
  const sh = $("calShare");
  if (sh) sh.addEventListener("click", () => { const u = new URL(location.href); u.searchParams.set("tab", "calendar"); u.searchParams.set("date", day.date); const t = u.toString(); (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(() => { sh.textContent = "Link copied"; }).catch(() => { window.prompt("Copy this link", t); }); });
  if (hooks.afterRender) hooks.afterRender(day, out);
}

$("calForm").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const typed = $("calDateText").value.trim() || $("calDate").value;
  showDay(typed || todayIso());
});
$("calDate").addEventListener("change", () => { $("calDateText").value = $("calDate").value; if ($("calDate").value) showDay($("calDate").value); });
$("calPrev").addEventListener("click", () => showDay(addDays($("calDate").value || todayIso(), -1)));
$("calNext").addEventListener("click", () => showDay(addDays($("calDate").value || todayIso(), 1)));
$("calToday").addEventListener("click", () => showDay(todayIso()));
calendarRoot.addEventListener("click", (ev) => {
  const b = ev.target.closest && ev.target.closest(".cal-link");
  if (!b) return;
  const hid = b.getAttribute("data-hymn-id");
  if (hid && window.LCS && window.LCS.openByHymnId(hid)) return;
  const page = b.getAttribute("data-page");
  if (page && window.ScanViewer) window.ScanViewer.show(page, null, b);
});
function initialDay() {
  const q = new URL(location.href).searchParams.get("date");
  showDay(q || todayIso(), false);
}
const qs = new URL(location.href).searchParams;
const wantHymnal = qs.get("tab") === "hymnal" || location.hash.length > 1 || qs.get("scan");
showTab(wantHymnal ? "hymnal" : "calendar", false);
