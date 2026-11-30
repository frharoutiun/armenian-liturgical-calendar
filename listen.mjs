// Reading audio, modelled exactly on the church's site (achrct.org, ScriptureReading component; see
// output/site_build/F1_ACHR_AUDIO_SPEC.md in the digitization project). Pure logic only (no DOM), so it can be tested under node.
//
// One reading plays, in this order:  introduction (+ gospel caption)  ->  1.0 s between texts  ->  1.2 s  ->  the passage audio.
// "Listen to all readings" does this for each reading with 1.8 s between readings.
// The introduction never contains a chapter or verse ("A reading from the book of Proverbs.").

export const GAP_TEXTS_MS = 1000;      // between the introduction and the caption
export const GAP_PASSAGE_MS = 1200;    // before the passage audio
export const GAP_READINGS_MS = 1800;   // between readings in "listen to all"
export const GAP_CHANT_MS = 800;       // between the clips of the Psalm / Meseti / Alleluia that precede a reading (owner rule, round 1)
export const GAP_AFTER_CHANTS_MS = 1200; // after the last of them, before 'A reading from ...' (same style as GAP_PASSAGE_MS)
export const STALL_MS = 8000;          // a clip that never starts playing is abandoned
export const RATE_EL = 1.2;            // ElevenLabs clips play at 1.2x on the church site
export const RATE_ESV = 1;             // the human ESV recording plays at normal speed
export const SPEECH_RATE = 0.9;        // browser speech-synthesis fallback
export const SPEECH_TIMEOUT_MS = 6000;
export const PASSAGE_TIMEOUT_MS = 15000;

export const LABELS = {
  listen: "▶ Listen", stop: "■ Stop", all: "Listen to all readings →", stopAll: "Stop listening →",
  unavailable: "Audio unavailable for this reading.", preparing: "Preparing audio…",
};

// The church site's preferred browser voices (used only when no recorded clip exists for a text).
export const VOICE_PREFERENCE = [
  "Microsoft Andrew Online (Natural) - English (United States)", "Microsoft Christopher Online (Natural) - English (United States)",
  "Microsoft Guy Online (Natural) - English (United States)", "Google US English Male", "Alex", "Microsoft David - English (United States)",
];
export function pickVoice(voices) {
  if (!voices || !voices.length) return null;
  for (const n of VOICE_PREFERENCE) { const v = voices.find((x) => x.name === n); if (v) return v; }
  const enUS = (v) => (v.lang || "").toLowerCase().replace("_", "-") === "en-us";
  const male = (v) => /male|david|alex|guy|mark|andrew|christopher|tom(?!my)/i.test(v.name) && !/female/i.test(v.name);
  const us = voices.filter(enUS);
  const m = us.find(male);
  if (m) return m;
  if (us.length) return us[0];
  const en = voices.filter((v) => (v.lang || "").toLowerCase().startsWith("en"));
  const pool = en.length ? en : voices;
  return pool.find(male) || pool[0] || null;
}

const norm = (t) => String(t == null ? "" : t).replace(/\s+/g, " ").trim();
// The church site names these books First/Second Samuel and First/Second Kings; the recorded introductions use the Septuagint names the owner's override uses in the feed.
const KINGDOMS = { "First Samuel": "First Kingdoms", "Second Samuel": "Second Kingdoms", "First Kings": "Third Kingdoms", "Second Kings": "Fourth Kingdoms" };
const kingdoms = (t) => String(t || "").replace(/\b(First|Second) (Samuel|Kings)\b/g, (m) => KINGDOMS[m] || m);

// introduction (+ caption) -> list of steps {text, clip}: clip is a clip id of our hosted ElevenLabs copy, or null (speech fallback).
// Gospels: the introduction and the caption each have a clip; older combined "intro + caption" clips are used when the caption
// alone was never recorded.
export function introSteps(index, introduction, caption) {
  const byText = (index && index.by_text) || {};
  const combined = (index && index.by_gospel_combined) || {};
  const introRaw = norm(introduction), cap = norm(caption);
  const intro = byText[introRaw] ? introRaw : kingdoms(introRaw);   // an introduction with no clip under its own wording is tried under the Kingdoms names
  if (!intro && !cap) return [];
  const steps = [];
  const iClip = intro ? byText[intro] || null : null;
  const cClip = cap ? byText[cap] || null : null;
  if (intro && cap && !cClip) {
    const both = combined[intro + " " + cap] || combined[intro + " " + cap.replace(/\.$/, "")] || null;
    if (both) return [{ text: intro + " " + cap, clip: both }];
  }
  if (intro) steps.push({ text: intro, clip: iClip });
  if (cap) steps.push({ text: cap, clip: cClip });
  return steps;
}

// Everything one reading plays. parts: [{kind:"esv", audioUrl, introduction, introductionCaption} | {kind:"apoc", introText, introClip, clips:[id]}]
// Returns {available, intro:[{text,clip}], passages:[{url?, clip?, rate}]}.
export function readingPlan(index, parts) {
  const ps = (parts || []).filter(Boolean);
  const first = ps[0];
  let intro = [];
  if (first) {
    if (first.kind === "esv") intro = introSteps(index, first.introduction, first.introductionCaption);
    else if (first.kind === "apoc") intro = first.introClip ? [{ text: first.introText || "", clip: first.introClip }] : introSteps(index, first.introText, null);
  }
  const passages = [];
  ps.forEach((p) => {
    if (p.kind === "esv" && p.audioUrl && /^https:\/\/audio\.esv\.org\//.test(p.audioUrl)) passages.push({ url: p.audioUrl, rate: RATE_ESV });
    if (p.kind === "apoc") (p.clips || []).forEach((c) => passages.push({ clip: c, rate: RATE_EL }));
  });
  return { available: passages.length > 0, intro, passages };
}

export const clipUrl = (base, index, id) => { const c = id && index && index.clips && index.clips[id]; return c ? String(base).replace(/\/?$/, "/") + c.file.replace(/^\.?\//, "") : null; };

// ---- Psalm / Meseti / Alleluia before a reading (owner standing rule, round 1; message 19 design: chants, ~1.2 s, 'A reading from ...', the reading).
// Items come from data/calendar/chant_audio/<year>.json (clip ids only; written by DATA scripts/build_chant_audio_ids.py from the feed).
// Which items belong to which reading: precedes_ref (the exact citation) wins; else first_reading / second_reading / gospel within the Jashoo list ("lead"), as the page places them.
const cite = (r) => String((r && (r.citationEn || r.citationKey)) || "").replace(/[\u2013\u2014]/g, "-").replace(/\s+/g, " ").trim();
const startOf = (c) => { const m = /^(.*?)\s*(\d+):(\d+)/.exec(c); return m ? m[1].toLowerCase() + "|" + m[2] + ":" + m[3] : c.toLowerCase(); };
const isGospel = (r) => r && String(r.kind || "").toLowerCase() === "gospel";
export function chantAssignments(readings, items) {
  const rs = readings || [], out = new Map();
  const lead = (() => { const m = rs.map((r, i) => i).filter((i) => rs[i].service && rs[i].service.class === "jashoo"); return m.length ? m : rs.map((r, i) => i); })();
  const ng = lead.filter((i) => !isGospel(rs[i])), gs = lead.filter((i) => isGospel(rs[i]));
  const gospelPos = (() => { for (const g of gs) { const before = lead.filter((i) => i < g && !isGospel(rs[i])); if (before.length) return g; } return gs.length ? gs[gs.length - 1] : null; })();
  const put = (i, it) => { if (i == null) return; if (!out.has(i)) out.set(i, []); out.get(i).push(it); };
  for (const it of items || []) {
    let at = null;
    if (it.precedes_ref) { const k = startOf(String(it.precedes_ref).replace(/[\u2013\u2014]/g, "-")); at = rs.findIndex((r) => startOf(cite(r)) === k); if (at < 0) at = null; }
    if (at == null) {
      if (it.precedes === "first_reading") at = ng.length ? ng[0] : (gs.length ? gs[0] : null);
      else if (it.precedes === "second_reading") at = ng.length > 1 ? ng[1] : (ng.length ? ng[ng.length - 1] : null);
      else if (it.precedes === "gospel") at = gospelPos;
    }
    put(at, it);
  }
  const ORD = { psalm: 1, mesedi: 2, alleluia: 3 };
  for (const [i, list] of out) list.sort((a, b) => (a.order != null && b.order != null ? a.order - b.order : 0) || (ORD[a.slot] || 9) - (ORD[b.slot] || 9));
  return out;
}
// The whole queue of one reading as plain operations (pure; day-extras.js executes it): chants (clip ids, 0.8 s apart), 1.2 s, introduction clips (1.0 s apart), 1.2 s, passages.
export function readingQueue(index, plan, chantIds) {
  const ops = [], ids = (chantIds || []).filter((c) => index && index.clips && index.clips[c]);
  ids.forEach((c, i) => { if (i > 0) ops.push({ op: "gap", ms: GAP_CHANT_MS }); ops.push({ op: "clip", clip: c, rate: RATE_EL, what: "chant" }); });
  if (ids.length) ops.push({ op: "gap", ms: GAP_AFTER_CHANTS_MS });
  (plan.intro || []).forEach((st, i) => { if (i > 0) ops.push({ op: "gap", ms: GAP_TEXTS_MS }); if (st.clip) ops.push({ op: "clip", clip: st.clip, rate: RATE_EL, what: "intro" }); });   // no clip: skipped, never the browser voice
  ops.push({ op: "gap", ms: GAP_PASSAGE_MS });
  (plan.passages || []).forEach((p) => ops.push({ op: "passage", url: p.url || null, clip: p.clip || null, rate: p.rate }));
  return ops;
}
