// Day page extras (W7/W8): fills each reading with English scripture, the Armenian Jashots text and the audio player,
// and each appointed hymn with its AI English translation (if present).
//   English, canonical books: fetched live in the reader's browser from ACHR's public scripture endpoint (Crossway ESV, under the
//   church's own licence; never stored in this repository). Apocrypha/deuterocanon: cached NRSVCE shards (the ESV has none).
//   data/scripture/index.json + shards/<book>.json   (W3)     audio: <audio repo>/audio/index.json (W5)     data/ai-en.json (W2)
import { buildLookup, findCitations, segmentsOf, bibleGatewayUrl, normBook } from "./scripture-match.mjs";
import { fetchEsvRef } from "./chants-english.mjs";
import { GAP_TEXTS_MS, GAP_PASSAGE_MS, GAP_READINGS_MS, STALL_MS, RATE_EL, PASSAGE_TIMEOUT_MS, LABELS, readingPlan, clipUrl, chantAssignments, readingQueue } from "./listen.mjs";

const ACHR_API = window.LC_ESV_API || "https://www.achrct.org/api/scripture";
const APOCRYPHA = new Set(["azariah", "baruch", "judith", "wisdom", "sirach", "tobit", "1maccabees", "2maccabees", "3maccabees", "4maccabees", "1esdras", "2esdras", "prayerofmanasseh", "susanna", "beldragon", "belandthedragon"]);
const AUDIO_BASE = (window.LC_AUDIO_BASE || "https://frharoutiun.github.io/armenian-liturgical-audio/").replace(/\/?$/, "/");
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const j = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + ": HTTP " + r.status); return r.json(); });

// The ESV copyright text is shown once, in the readings tab's Sources disclosure, not under every reading.
const esvCopies = new Set();
function noteCopy(t) {
  esvCopies.add(t);
  const box = document.getElementById("src-esv");
  if (box) box.innerHTML = [...esvCopies].map((c) => `<p class="cal-note cal-esv-copy">${esc(c)}</p>`).join("");
}
let indexP = null, audioP = null, aiP = null, attrP = null, arakAttrP = null;
const shardP = {}, arakP = {};
const getIndex = () => indexP || (indexP = j("data/scripture/index.json").then((d) => ({ citations: d.citations, lookup: buildLookup(d.citations), ranges: parsedRanges(d.citations) })));
const getAttr = () => attrP || (attrP = j("data/scripture/attribution.json").catch(() => null));
const getAudio = () => audioP || (audioP = j(AUDIO_BASE + "audio/index.json").catch(() => null));
const chantP = {};
const getChantIds = (year) => chantP[year] || (chantP[year] = j("data/calendar/chant_audio/" + year + ".json").then((d) => d.days || {}).catch(() => ({})));   // id-only map (no text), see scripts/build_chant_audio_ids.py in the data repo
// Gospel captions are LOGGED FROM THE PRINTED BOOKS (Jashots Kirk; round 6), never taken from achrct.org's own table and never guessed: a Gospel with no caption in our table is read without one.
let capP = null;
const getCaptions = () => capP || (capP = j("data/calendar/gospel_captions.json").then((d) => { const m = {}; for (const [k, v] of Object.entries(d.table || {})) m[k.replace(/\s+/g, "").toLowerCase()] = v; return m; }).catch(() => ({})));
const isGospelRef = (ref) => /^(matthew|mark|luke|john)\s/i.test(String(ref || ""));
async function withOurCaption(d, ref) {
  if (!d || !isGospelRef(ref)) return d;
  const caps = await getCaptions();
  const c = caps[String(ref).replace(/\s+/g, "").toLowerCase()];
  return Object.assign({}, d, { introductionCaption: c ? c.en : null, captionSource: c ? c.src : null, captionHy: c ? c.hy : null });
}
const getAi = () => aiP || (aiP = j("data/ai-en.json").catch(() => ({ items: {} })));
const getArakAttr = () => arakAttrP || (arakAttrP = j("data/scripture/arak29/attribution.json").catch(() => null));
// Armenian Bible text (Arak29, 1895 Constantinople edition), keyed by the engine's citation key; one shard per book.
const getArak = (slug) => arakP[slug] || (arakP[slug] = j("data/scripture/arak29/t/" + slug + ".json").then((d) => d.citations).catch(() => null));
async function arakEntry(reading) {
  const a = reading.arak29;
  if (!a) return null;
  const sh = await getArak(a.shard);
  return (sh && sh[a.key]) || null;
}
const getShard = (name) => shardP[name] || (shardP[name] = j("data/scripture/shards/" + name + ".json").then((d) => d.citations));

function parsedRanges(citations) {
  const by = {};
  for (const k of Object.keys(citations)) {
    const x = /^(.+)\|(\d+):(\d+)-(\d+):(\d+)$/.exec(k);
    if (!x) continue;
    (by[normBook(x[1])] = by[normBook(x[1])] || []).push({ key: k, a: [+x[2], +x[3]], b: [+x[4], +x[5]] });
  }
  return by;
}
const cmp = (p, q) => (p[0] - q[0]) || (p[1] - q[1]);
// A cached citation that contains the segment (used when the exact range is not cached but a larger one is).
function containing(ranges, seg) {
  const list = ranges[normBook(seg.book)] || [];
  const a = [seg.ch1, seg.v1], b = [seg.ch2, seg.v2];
  return list.find((r) => cmp(r.a, a) <= 0 && cmp(r.b, b) >= 0) || null;
}
const inRange = (ref, seg) => { const [c, v] = ref.split(":").map(Number); return cmp([c, v], [seg.ch1, seg.v1]) >= 0 && cmp([c, v], [seg.ch2, seg.v2]) <= 0; };

async function gather(reading) {
  const idx = await getIndex();
  const out = [];
  for (const { segment, key } of findCitations(idx.lookup, reading.passage)) {
    let usedKey = key, sliced = false;
    if (!usedKey && segment.v1 != null) { const c = containing(idx.ranges, segment); if (c) { usedKey = c.key; sliced = true; } }
    const rec = { segment, key: usedKey, exactKey: key, sliced, en: null, hy: [], status: "missing" };
    if (usedKey) {
      const meta = idx.citations[usedKey];
      try {
        const shard = await getShard(meta.shard);
        const c = shard[meta.id];
        if (c) {
          if (c.en && c.en.verses && c.en.verses.length) {
            rec.en = c.en.verses.filter((v) => !sliced || inRange(v.r, segment));
            if (!rec.en.length) rec.en = null;
          }
          rec.hy = c.hy || [];
          rec.status = rec.en ? "en" : "hy";
        }
      } catch (e) { rec.status = "error"; }
    }
    out.push(rec);
  }
  return out;
}

// "Isaiah 52:7-10", "Acts 5:31-6:7", "Psalm 132:9" -> a passage the existing lookup understands (null when the string is not simple).
function parseRef(ref) {
  const m = /^(.+?) (\d+)(?::(\d+))?(?:-(\d+)(?::(\d+))?)?$/.exec(String(ref || "").trim());
  if (!m) return null;
  const ch1 = +m[2], v1 = m[3] != null ? +m[3] : null;
  let ch2 = ch1, v2 = v1;
  if (m[4] != null) { if (m[5] != null) { ch2 = +m[4]; v2 = +m[5]; } else v2 = +m[4]; }
  return { book: m[1], ch1, v1, ch2, v2 };
}
// Verses the ESV omits or numbers differently from the KJV (Arak29's English column is the KJV, so matching is done in KJV numbering).
const ESV_OMITS = { Matthew: ["17:21", "18:11", "23:14"], Mark: ["7:16", "9:44", "9:46", "11:26", "15:28"], Luke: ["17:36", "23:17"], John: ["5:4"], Acts: ["8:37", "15:34", "24:7", "28:29"], Romans: ["16:24"], "1 John": ["5:7"] };
function omittedIn(p) {
  const list = (p && ESV_OMITS[p.book]) || [];
  return list.filter((r) => { const [c, v] = r.split(":").map(Number); return cmp([c, v], [p.ch1, p.v1 == null ? 0 : p.v1]) >= 0 && cmp([c, v], [p.ch2, p.v2 == null ? 9999 : p.v2]) <= 0; });
}
const ROMAN = { iii: "3", ii: "2", i: "1" };
function esvQuery(seg) {
  if (typeof seg === "string") return seg;
  const book = String(seg.book).replace(/^(iii|ii|i)\s+/i, (m, r) => ROMAN[r.toLowerCase()] + " ");
  if (seg.ch2 == null || (seg.v1 != null && seg.v2 == null)) return seg.v1 != null ? `${book} ${seg.ch1}:${seg.v1}` : `${book} ${seg.ch1}`;   // the Tonatsoyts does not print where the reading ends: the endpoint rejects whole chapters, so only the first verse is requested (the badge says the range is unconfirmed)
  const same = seg.ch1 === seg.ch2;
  let r = `${book} ${seg.ch1}`;
  if (seg.v1 != null) { r += ":" + seg.v1; if (!same) r += "-" + seg.ch2 + ":" + seg.v2; else if (seg.v2 !== seg.v1) r += "-" + seg.v2; }
  else if (!same) r += "-" + seg.ch2;
  return r;
}
// Keep only text-level markup from the endpoint's HTML (no scripts, links, styles or ids).
const ALLOW = new Set(["P", "H3", "H4", "B", "I", "EM", "STRONG", "SPAN", "SUP", "BR", "BLOCKQUOTE", "DIV"]);
function cleanHtml(html) {
  const doc = new DOMParser().parseFromString("<body>" + html + "</body>", "text/html");
  const walk = (n) => {
    [...n.childNodes].forEach((c) => {
      if (c.nodeType === 3) return;
      if (c.nodeType !== 1 || !ALLOW.has(c.tagName)) { if (c.nodeType === 1 && /^(SCRIPT|STYLE|IFRAME|OBJECT)$/.test(c.tagName)) c.remove(); else { while (c.firstChild) n.insertBefore(c.firstChild, c); c.remove(); } return; }
      [...c.attributes].forEach((at) => { if (at.name !== "class") c.removeAttribute(at.name); else c.setAttribute("class", c.getAttribute("class").replace(/[^\w -]/g, "")); });
      walk(c);
    });
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
// One shared, polite queue for every ESV request of the page (readings and chants): cached in sessionStorage, spaced out, retried once when the service says "busy".
function fetchEsv(ref) { return fetchEsvRef(ref); }
const bgLink = (seg) => `https://www.biblegateway.com/passage/?search=${encodeURIComponent(esvQuery(seg))}&version=ESV`;
const isApoc = (seg) => APOCRYPHA.has(normBook(seg.book));

// One block per reading; canonical segments are filled in afterwards so the Armenian text and hymns never wait on the network.
function englishBlock(recs, correctedRef, audio) {
  const box = document.createElement("div");
  box.className = "cal-en";
  recs.forEach((r) => {
    const part = document.createElement("div");
    part.className = "cal-en-part";
    const pi = audio ? expectPart(audio) : -1;
    if (isApoc(r.segment)) {
      if (audio) apocPart(audio, pi, r);
      if (r.en && r.en.length) part.innerHTML = '<div class="cal-sub">English (NRSVCE)</div><p class="cal-verses">' + r.en.map((v) => `<sup>${esc(v.r.split(":").pop())}</sup>${esc(v.t)}`).join(" ") + "</p>";
      else part.innerHTML = `<div class="cal-sub">English (NRSVCE)</div><p class="cal-pending">English text pending. <a href="${esc(bibleGatewayUrl({ book: r.segment.book, segments: [r.segment] }))}" target="_blank" rel="noopener">Read this passage on BibleGateway (NRSVCE)</a></p>`;
    } else {
      const ref = correctedRef || esvQuery(r.segment);
      part.innerHTML = `<div class="cal-sub">English (ESV): ${esc(ref)}</div><p class="cal-pending cal-loading">Loading ESV text from achrct.org…</p>`;
      fillEsv(part, correctedRef || r.segment, ref, audio, pi);
    }
    box.appendChild(part);
  });
  return box;
}
// Canonical reading with a confirmed English range: ask for that range once, whatever the Armenian segments were.
function correctedBlock(ref, audio) {
  const box = document.createElement("div");
  box.className = "cal-en";
  const part = document.createElement("div");
  part.className = "cal-en-part";
  part.innerHTML = `<div class="cal-sub">English (ESV): ${esc(ref)}</div><p class="cal-pending cal-loading">Loading ESV text from achrct.org…</p>`;
  fillEsv(part, ref, ref, audio, audio ? expectPart(audio) : -1);
  box.appendChild(part);
  return box;
}
function fillEsv(part, seg, ref, audio, pi) {
  fetchEsv(ref).then((d0) => withOurCaption(d0, ref)).then((d) => {
    const body = document.createElement("div");
    body.className = "cal-esv";
    if (d.introduction) { const p = document.createElement("p"); p.className = "cal-note"; p.textContent = d.introduction + (d.introductionCaption ? " (" + d.introductionCaption + ")" : ""); if (d.captionSource) p.title = "Caption as printed in the " + d.captionSource + (d.captionHy ? ": " + d.captionHy : ""); body.appendChild(p); }
    const t = document.createElement("div"); t.className = "cal-verses"; t.innerHTML = cleanHtml(d.html); body.appendChild(t);
    if (d.copyright) noteCopy(d.copyright);
    part.querySelector(".cal-loading").replaceWith(body);
    if (audio) settlePart(audio, pi, { kind: "esv", audioUrl: d.audioAvailable ? d.audioUrl : null, introduction: d.introduction, introductionCaption: d.introductionCaption });
  }).catch(() => {
    if (audio) settlePart(audio, pi, null);
    const el = part.querySelector(".cal-loading");
    if (el) { el.classList.remove("cal-loading"); el.innerHTML = `English text could not be loaded right now (offline, or the achrct.org service is busy). <a href="${esc(bgLink(seg))}" target="_blank" rel="noopener">Read this passage on BibleGateway (ESV)</a> · <a href="https://www.esv.org/${encodeURIComponent(ref)}/" target="_blank" rel="noopener">esv.org</a>`; }
  });
}

const rangeLabel = (e) => (e ? String(e).replace(/^[^\d]*(?=\d)/, "") : "");
const fmtRange = (r) => String(r || "").replace(/^(\d+):(\d+)-\1:(\d+)$/, "$1:$2-$3");
// Visible check of Armenian vs English verse numbering: it is never silent.
function versBadge(reading, entry) {
  const v = reading.versification || { status: "match" };
  const st = entry ? entry.status : v.status;
  const ar = fmtRange(entry && entry.armenian_range ? entry.armenian_range : "");
  const en = (entry && entry.english_ref_should_be) || v.englishRefShouldBe || "";
  const p = parseRef(en);
  const omit = omittedIn(p);
  const omitNote = omit.length ? ` The ESV omits or numbers differently the KJV verse${omit.length > 1 ? "s" : ""} ${omit.join(", ")}; the English below is the church's ESV for this range.` : "";
  if (v.compound && st !== "differs") return `<p class="vers-line vers-warn"><strong>Numbering not compared</strong>: a compound citation (several passages); the English is requested passage by passage.${esc(omitNote)}</p>`;
  if (st === "match") return `<p class="vers-line vers-ok">Verse numbers agree: Armenian ${esc(ar || "")} = English ${esc(rangeLabel(en))}.${esc(omitNote)}</p>`;
  if (st === "differs") return `<p class="vers-line vers-diff"><strong>Numbering differs</strong>: Armenian ${esc(ar || v.armenianPrinted || "")} corresponds to English ${esc(en)}; the English is for that range.${esc(omitNote)}</p>`;
  return `<p class="vers-line vers-warn"><strong>Numbering not confirmed</strong>: ${esc((entry && entry.note) || v.note || "the Armenian and English verse numbers could not be paired with certainty")}. The English follows the printed citation and may not cover exactly the same verses.</p>`;
}
function arakHtml(entry, reading, attr) {
  if (!entry || !entry.verses || !entry.verses.length) return "";
  let lastCh = null;
  const verses = entry.verses.map((x) => { const [c, v] = String(x.r).split(":"); const lab = c !== lastCh ? c + ":" + v : v; lastCh = c; return `<sup>${esc(lab)}</sup>${esc(x.t)}`; }).join(" ");
  const src = attr && attr.armenian_text ? "Armenian Bible, 1895 Constantinople edition, text from Arak29 (arak29.org)." : "Armenian Bible, 1895 edition (Arak29).";
  return `<div class="cal-hy-primary"><div class="cal-sub">Armenian &middot; ${esc(entry.armenian_printed || "")}</div><p class="script-original hy-text cal-verses" lang="hy">${verses}</p></div>`;
}

function armenianHtml(recs, reading, hasPrimary) {
  const parts = [];
  recs.forEach((r) => {
    const want = reading.service && reading.service.class;
    const hy = (r.hy || []).slice().sort((a, b) => (b.service_class === want) - (a.service_class === want) || (b.closes === true) - (a.closes === true))[0];
    if (hy && hy.text) parts.push({ hy, key: r.key });
  });
  if (!parts.length) return "";
  const pages = [...new Set(parts.flatMap((p) => p.hy.pdf_pages || []))];
  const btns = pages.length ? "Source: Jashots, scan p." + pages.slice(0, 4).join(", ") + "." : "";
  return `<details class="cal-hy"><summary>${hasPrimary ? "Jashots printed-page transcription (second layer)" : "Armenian reading (Ճաշոց, Jashots)"}</summary>${parts.map((p) => `<div class="script-original hy-text" lang="hy">${esc(p.hy.text).replace(/\n/g, "<br>")}</div>`).join("")}<div class="cal-note">AI-assisted transcription of the printed Jashots; proofreading in progress. ${btns}</div></details>`;
}

// ---- reading audio: exactly as on achrct.org (see listen.mjs and F1_ACHR_AUDIO_SPEC.md) ----
// Each reading gets one "Listen" control. It speaks the short introduction (and, for Gospels, the caption) from our hosted
// ElevenLabs clips, waits, then plays the Crossway human ESV recording (or, for Apocrypha, our own voiced passage clips).
function newAudioBox() {
  const box = document.createElement("div");
  box.className = "cal-audio cal-listen";
  box.dataset.state = "pending";
  box.innerHTML = `<span class="cal-note cal-audio-wait">${LABELS.preparing}</span>`;
  box._parts = []; box._expected = 0; box._settled = 0; box._plan = null;
  return box;
}
function expectPart(box) { return box._expected++; }
function settlePart(box, idx, part) {
  box._parts[idx] = part; box._settled++;
  if (box._settled >= box._expected) finalizeAudio(box);
}
async function apocPart(box, idx, rec) {
  const ai = await getAudio();
  let e = ai && ai.by_citation && ai.by_citation[rec.exactKey || rec.key];
  // Round 4: the exact/segment key can be a renumbered (NRSVCE) or one-verse sibling whose `text` list is empty while the clip sits under the printed full range
  // (Judith 15:7-16:3, Esther 10:4-9, Daniel 3:1-90): use the same-book citation with a clip that overlaps the passage most.
  if (ai && ai.by_citation && (!e || !(e.text || []).length) && rec.segment && rec.segment.book) {
    const sg = rec.segment, nb = normBook(sg.book); let best = null, bestN = 0;
    for (const [k, v] of Object.entries(ai.by_citation)) {
      const x = /^(.+)\|(\d+):(\d+)-(\d+):(\d+)$/.exec(k); if (!x || normBook(x[1]) !== nb || !(v.text || []).length) continue;
      const a = [+x[2], +x[3]], b = [+x[4], +x[5]], lo = cmp(a, [sg.ch1, sg.v1]) > 0 ? a : [sg.ch1, sg.v1], hi = cmp(b, [sg.ch2, sg.v2]) < 0 ? b : [sg.ch2, sg.v2];
      if (cmp(lo, hi) > 0) continue;
      const n = (hi[0] - lo[0]) * 1000 + (hi[1] - lo[1]) + 1; if (n > bestN) { bestN = n; best = v; }
    }
    if (best) e = best;
  }
  settlePart(box, idx, e ? { kind: "apoc", introText: e.intro_text, introClip: e.intro, clips: e.text || [] } : null);
}
async function finalizeAudio(box) {
  const ai = (await getAudio()) || {};
  box._plan = readingPlan(ai, box._parts);
  if (box._plan.available) {
    box.dataset.state = "ready";
    box.innerHTML = `<button type="button" class="nav-btn cal-listen-btn">${LABELS.listen}</button><audio controls hidden class="scripture-reading-player" preload="none"></audio>`;
  } else {
    box.dataset.state = "none";
    box.innerHTML = `<p class="cal-note cal-audio-none">${LABELS.unavailable}</p>`;
  }
}
const LA = { token: 0, clip: null, all: false };   // no browser voice anywhere: a text without a recorded clip is skipped
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function setListening(box, on) {
  const b = box.querySelector(".cal-listen-btn"), pl = box.querySelector(".scripture-reading-player");
  if (b) b.textContent = on ? LABELS.stop : LABELS.listen;
  if (box.dataset.state === "ready" || box.dataset.state === "listening") box.dataset.state = on ? "listening" : "ready";
  if (pl && !on) { pl.pause(); pl.hidden = true; }
}
function setAll(on) {
  LA.all = on;
  document.querySelectorAll(".cal-listall-btn").forEach((b) => { b.textContent = on ? LABELS.stopAll : LABELS.all; });
}
function stopAll() {
  LA.token++;
  if (LA.clip) LA.clip.pause();
  document.querySelectorAll(".cal-listen").forEach((b) => setListening(b, false));
  setAll(false);
}
// Resolves when the element has finished, failed, been paused, or never started playing within 8 s.
function playOn(el, src, rate, volume) {
  return new Promise((resolve) => {
    let done = false, timer;
    const fin = () => {
      if (done) return; done = true; clearTimeout(timer);
      el.removeEventListener("ended", fin); el.removeEventListener("error", fin); el.removeEventListener("pause", fin); el.removeEventListener("playing", started);
      resolve();
    };
    const started = () => clearTimeout(timer);
    timer = setTimeout(fin, STALL_MS);
    el.addEventListener("ended", fin, { once: true }); el.addEventListener("error", fin, { once: true }); el.addEventListener("pause", fin, { once: true }); el.addEventListener("playing", started, { once: true });
    el.src = src; el.currentTime = 0; el.playbackRate = rate; el.volume = volume;
    el.addEventListener("loadedmetadata", () => { el.playbackRate = rate; el.volume = volume; }, { once: true });
    el.play().catch(fin);
  });
}
async function listenReading(box, token) {
  const plan = box._plan;
  if (!plan || !plan.available) return;
  const alive = () => LA.token === token;
  const ai = (await getAudio()) || {};
  setListening(box, true);
  if (!LA.clip) LA.clip = new Audio();
  // owner rule: the Psalm / Meseti / Alleluia that precede this reading play first, then a pause, then 'A reading from ...' and the reading
  let chantIds = [];
  try {
    const day = window.LCCurrentDay, det = box.closest("details.cal-reading"), ri = det ? +det.dataset.ri : -1;
    if (day && day.date && ri >= 0) { const items = (await getChantIds(String(day.date).slice(0, 4)))[day.date] || []; const m = chantAssignments(day.readings || [], items).get(ri); chantIds = (m || []).flatMap((it) => it.ids); }
  } catch (e) { chantIds = []; }
  if (!alive()) return;
  const player = box.querySelector(".scripture-reading-player");
  for (const o of readingQueue(ai, plan, chantIds)) {
    if (!alive()) return;
    if (o.op === "gap") await sleep(o.ms);
    else if (o.op === "clip") { const url = clipUrl(AUDIO_BASE, ai, o.clip); if (url) await playOn(LA.clip, url, o.rate, 1); }
    else if (o.op === "passage") { const url = o.url || clipUrl(AUDIO_BASE, ai, o.clip); if (!url || !player) continue; player.hidden = false; await playOn(player, url, o.rate, 1); }
  }
  if (alive()) setListening(box, false);
}
async function waitReady(det) {
  const t0 = Date.now();
  while (Date.now() - t0 < PASSAGE_TIMEOUT_MS) {
    const box = det.querySelector(".cal-listen");
    if (box && (box.dataset.state === "ready" || box.dataset.state === "none")) return box;
    await sleep(150);
  }
  return null;
}
async function listenAll(root) {
  stopAll();
  const token = LA.token;
  setAll(true);
  const main = [...root.querySelectorAll("#panel-readings > .cal-readings details.cal-reading")];
  const other = [...root.querySelectorAll("#panel-readings details.cal-other[open] details.cal-reading")];
  const list = main.concat(other);
  for (let i = 0; i < list.length; i++) {
    if (LA.token !== token) return;
    const det = list[i];
    det.open = true;
    det.scrollIntoView({ block: "start", behavior: "smooth" });
    const box = await waitReady(det);
    if (LA.token !== token) return;
    if (box && box.dataset.state === "ready") {
      await listenReading(box, token);
      if (LA.token !== token) return;
      if (i < list.length - 1) { await sleep(GAP_READINGS_MS); }
    }
  }
  if (LA.token === token) setAll(false);
}
document.addEventListener("click", (ev) => {
  const t = ev.target && ev.target.closest ? ev.target : null;
  if (!t) return;
  const one = t.closest(".cal-listen-btn");
  if (one) {
    const box = one.closest(".cal-listen");
    if (box.dataset.state === "listening") { stopAll(); return; }
    stopAll();
    listenReading(box, LA.token);
    return;
  }
  const all = t.closest(".cal-listall-btn");
  if (all) { if (LA.all) stopAll(); else listenAll(document); }
});
window.addEventListener("pagehide", () => { try { stopAll(); } catch (e) { /* ignore */ } });
window.LCListen = { stopAll, listenAll };

async function readingBody(reading) {
  const recs = await gather(reading);
  const [entry, arakAttr] = await Promise.all([arakEntry(reading).catch(() => null), getArakAttr()]);
  const wrap = document.createElement("div");
  const confirmed = entry && entry.english_ref_should_be && entry.status !== "needs_review" && !(reading.versification && reading.versification.compound);
  const eref = confirmed ? entry.english_ref_should_be : null;
  const parsed = eref && parseRef(eref);
  const apocBook = recs.length && isApoc(recs[0].segment);
  // two columns: Armenian on the left, English on the right (stacked on phones)
  const grid = document.createElement("div"); grid.className = "rd-grid";
  const colHy = document.createElement("div"); colHy.className = "rd-col rd-hy-col";
  const colEn = document.createElement("div"); colEn.className = "rd-col rd-en-col";
  const audioBox = newAudioBox();
  const prim = arakHtml(entry, reading, arakAttr);
  if (prim) colHy.insertAdjacentHTML("beforeend", prim);
  if (eref && parsed && !apocBook) colEn.appendChild(correctedBlock(esvQuery(eref), audioBox));
  else if (eref && parsed && apocBook) {
    const rrecs = await gather({ passage: { ...parsed, book: recs[0].segment.book } });
    colEn.appendChild(englishBlock(rrecs.length ? rrecs : recs, null, audioBox));
  } else if (entry && entry.digest && !apocBook) {
    // K1: a printed range of hundreds of verses is the Jashots' digest (Genesis 4:1-50:26 for the Forefathers), not a passage: the ESV service is not asked for it
    const box = document.createElement("div"); box.className = "cal-en";
    box.innerHTML = `<div class="cal-en-part"><div class="cal-sub">English (ESV)</div><p class="cal-pending">${esc(entry.note || "This reading is a digest of the book, not a single passage.")} <a href="${esc(bibleGatewayUrl({ book: recs.length ? recs[0].segment.book : "Genesis", segments: [{ ch1: 4, v1: 1, ch2: 4, v2: 26 }] }))}" target="_blank" rel="noopener">Read Genesis 4 on BibleGateway (ESV)</a></p></div>`;
    colEn.appendChild(box);
  } else if (recs.length && (reading.flags || []).includes("invalid_reference") && !apocBook) {
    // the printed citation is impossible (a verse beyond the end of the chapter, an end before the start): never ask the ESV service for it
    const box = document.createElement("div"); box.className = "cal-en";
    box.innerHTML = `<div class="cal-en-part"><div class="cal-sub">English (ESV)</div><p class="cal-pending">The citation as printed (${esc(reading.citationKey || "")}) does not exist with these numbers in the Bible, so no English is requested; the Tonatsoyts entry needs a page check.</p></div>`;
    colEn.appendChild(box);
  } else if (recs.length) colEn.appendChild(englishBlock(recs, null, audioBox));
  colHy.insertAdjacentHTML("beforeend", armenianHtml(recs, reading, !!prim));
  grid.append(colHy, colEn);
  wrap.appendChild(grid);
  wrap.insertAdjacentHTML("beforeend", versBadge(reading, entry));
  if (!audioBox._expected) { audioBox.dataset.state = "none"; audioBox.innerHTML = `<p class="cal-note cal-audio-none">${LABELS.unavailable}</p>`; }
  wrap.appendChild(audioBox);
  if (reading.jashots && reading.jashots.introEn) wrap.insertAdjacentHTML("beforeend", `<p class="cal-note rd-intro">Introduction: ${esc(reading.jashots.introEn)}</p>`);
  // the status dot in the row's summary follows the final (Arak29-checked) numbering status
  const v = reading.versification || {};
  const st = v.compound ? "grey" : (entry ? entry.status : v.status) === "differs" ? "amber" : (entry ? entry.status : v.status) === "needs_review" ? "red" : (entry ? entry.status : v.status) === "match" ? "green" : "grey";
  wrap.setAttribute("data-vers-kind", st);
  return wrap;
}

// ---- hymn AI translation ----
async function hymnExtra(h) {
  // Only a resolved hymn gets its AI translation shown; an ambiguous one must not borrow a candidate's text.
  const hid = h.resolved && h.resolved.hymnId ? h.resolved.hymnId : (!h.resolved && (h.links || []).length >= 1 && /^linked/.test(h.status || "") ? h.links[0].hymnId : null);
  const links = hid ? [{ hymnId: hid }] : [];
  if (!links.length || !window.LCS) return "";
  const [ai, _] = await Promise.all([getAi(), window.LCS.ready]);
  const map = window.LCS.anchorMap;
  if (!map || !map.hymn || !map.stanza) return "";
  const loc = map.hymn[links[0].hymnId];
  if (!loc) return "";
  const items = (ai && ai.items) || {};
  const hits = Object.keys(map.stanza).filter((a) => map.stanza[a][0] === loc[0] && map.stanza[a][1] === loc[1] && items[a]).slice(0, 2);
  if (!hits.length) return "";
  const label = (ai && ai.label) || "AI translation (Claude)";
  // ONE English per stanza (E1): the English published with the Krapar Sharagnots where the stanza is a Krapar verse, else ours.
  const corpus = window.LCS.corpus && window.LCS.corpus();
  const verseOf = (a) => { const m = map.stanza[a], sec = corpus && m && corpus[m[0]]; if (!sec) return null; let rem = m[2]; for (const st of sec.stanzas) { if (rem < st.verses.length) return st.verses[rem]; rem -= st.verses.length; } return null; };
  return hits.map((a) => {
    const v = verseOf(a);
    if (v && v.en) return `<div class="cal-ai"><span class="ai-label ai-label-krapar" title="Machine translation published with the Krapar Sharagnots hymnal; not reviewed by a person">AI translation (Krapar Sharagnots)</span> ${esc(v.en)}</div>`;
    return `<div class="cal-ai"><span class="ai-label" title="Machine translation, not reviewed by a person">${esc(label)}</span> ${esc(typeof items[a] === "string" ? items[a] : items[a].t)}</div>`;
  }).join("");
}

async function afterRender(day, root) {
  const attr = await getAttr();
  const art = root.querySelector("#sec-notes") || root.querySelector("article");
  if (!attr || !art || root.querySelector(".cal-rsv-note")) return;
  const apoc = [...root.querySelectorAll(".cal-en-part")].some((p) => /NRSVCE/.test(p.textContent));
  const arak = await getArakAttr();
  const msg = "Canonical English scripture is the ESV, loaded live from the ACHR website (achrct.org) under the church's Crossway licence; it is not stored on this site. "
    + (apoc && attr.english ? attr.english.copyright + " " : "")
    + (arak ? "Armenian scripture verses: " + arak.armenian_text + " English verses shown beside the Psalm, Mesedi and Alleluia are the King James Version (public domain). " : "Armenian reading text is from the Jashots. ")
    + "Hymn text of the Sharagnots supplement is the Unicode edition prepared by Fr Ghevond Ajemian, checked against the printed scan; Krapar sections are from the Krapar Sharagnots. The Armenian Bible text (Arak29) and the Sharagnots Unicode text are used with permission. Audio: the short spoken introductions are AI-generated speech; the canonical passages are the human-read ESV audio from Crossway. This is a draft: items marked needs review are not confirmed.";
  art.insertAdjacentHTML("beforeend", `<p class="cal-foot cal-rsv-note">${esc(msg)}</p>`);
}

window.LCalendarHooks = Object.assign(window.LCalendarHooks || {}, { readingBody, afterRender, hymnExtra });
