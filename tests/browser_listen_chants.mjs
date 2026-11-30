// Manual browser check of the reading audio (needs Google Chrome and network access to achrct.org). Not run by deploy.sh.
//   node /tmp/.../srv.mjs &   (serves the site and the audio repo on :4192)   then   node tests/browser_listen.mjs 2027-04-04
// It stubs media playback (no sound), records every play() call in order, and prints the sequence for a single reading and for "listen to all".
import { spawn } from "node:child_process";
const dates = process.argv.slice(2).filter((x) => /^\d{4}-/.test(x));
const live = process.argv[3] === "live";   // "live": test https://frharoutiun.github.io/armenian-liturgical-calendar/ itself instead of the local server
const CH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const port = 9333 + Math.floor(Math.random() * 300);
const chrome = spawn(CH, ["--headless=new", "--disable-gpu", `--remote-debugging-port=${port}`, "--user-data-dir=/private/tmp/f1/prof" + port, "--window-size=1280,2000", "about:blank"], { stdio: "ignore" });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let tabs; for (let i = 0; i < 50; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs.length) break; } catch (e) { /* wait */ } await sleep(200); }
const ws = new WebSocket(tabs.find((t) => t.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0; const pend = new Map(); const logs = [];
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pend.has(d.id)) { pend.get(d.id)(d); pend.delete(d.id); } else if (d.method === "Runtime.consoleAPICalled") logs.push(d.params.args.map((a) => a.value).join(" ")); else if (d.method === "Runtime.exceptionThrown") logs.push("EXC " + JSON.stringify(d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description || d.params.exceptionDetails.text)); };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => { const r = await send("Runtime.evaluate", { expression: expr, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : r; };
await send("Runtime.enable"); await send("Page.enable");
await send("Page.addScriptToEvaluateOnNewDocument", { source: `
  if (!${live}) window.LC_AUDIO_BASE = "http://localhost:4192/audio-repo/"; window.__plays = []; window.__speech = [];
  const proto = HTMLMediaElement.prototype;
  proto.play = function () { const el = this; window.__plays.push({ t: performance.now(), src: el.src.replace("http://localhost:4192/audio-repo/", "audio-repo/").replace("https://frharoutiun.github.io/armenian-liturgical-audio/", "audio-repo/"), rate: el.playbackRate, cls: el.className || "clip" , t: Date.now() });
    setTimeout(() => { el.dispatchEvent(new Event("playing")); setTimeout(() => el.dispatchEvent(new Event("ended")), 30); }, 20); return Promise.resolve(); };
  proto.pause = function () { this.dispatchEvent(new Event("pause")); };
  window.speechSynthesis && (window.speechSynthesis.speak = (u) => { window.__speech.push(u.text); setTimeout(() => u.onend && u.onend(), 10); });
` });

import fs from "node:fs";
const ai = JSON.parse(fs.readFileSync("/Users/frharoutiun/Documents/Church/Coding/08 - Liturgical Audio/audio/index.json", "utf8"));
const byFile = {}; for (const [k, c] of Object.entries(ai.clips)) byFile[c.file] = { id: k, kind: c.kind };
let bad = 0;
for (const date of dates) {
  await send("Page.navigate", { url: "http://localhost:4192/" + `?tab=calendar&date=${date}&x=${Date.now()}` });
  await sleep(Number(process.env.LOADWAIT || 14000));
  console.log("  states:", JSON.stringify(await ev(`[...document.querySelectorAll(".cal-listen")].map(b=>b.dataset.state)`)), "buttons:", await ev(`document.querySelectorAll(".cal-listall-btn").length`));
  await ev(`window.__plays.length = 0; document.querySelector('.cal-listall-btn') && document.querySelector('.cal-listall-btn').click()`);
  let last = -1, still = 0;
  for (let i = 0; i < 150; i++) { await sleep(1000); const n = await ev(`window.__plays.length`); const lab = await ev(`(document.querySelector('.cal-listall-btn')||{}).textContent`); if (n === last) still++; else still = 0; last = n; if (i % 20 === 19) console.log('   t+' + (i + 1) + 's plays', n, JSON.stringify(await ev(`[...document.querySelectorAll('.cal-listen')].map(b=>b.dataset.state)`))); if (still >= 6 || /Listen to all/.test(lab || "") && n > 0 && still >= 3) break; }
  const plays = await ev(`window.__plays.map(p=>({t:p.t,src:p.src,cls:p.cls}))`);
  const rows = plays.map((p) => { const m = /(clips\/[0-9a-f]+\.mp3)/.exec(p.src); const c = m && byFile[m[1]]; return { t: Math.round(p.t), what: c ? c.kind : (/esv\.org/.test(p.src) ? "ESV-passage" : "other:" + p.src.slice(-30)), id: c && c.id }; });
  console.log('  unavailable readings:', JSON.stringify(await ev(`[...document.querySelectorAll('.cal-listen[data-state=none]')].map(b=>(b.closest('details.cal-reading').querySelector('.rd-cite')||{}).textContent)`)));
  const speech = await ev(`window.__speech`);
  const nones = await ev(`[...document.querySelectorAll('.cal-audio-none')].length`);
  // structure: chants (chant_verse / chant_alleluia_x3) precede the intro of their reading; gap between last chant start and the intro >= 1.2 s - clip length stub
  let ok = true, firstChant = rows.findIndex((r) => /^chant/.test(r.what)), intros = rows.filter((r) => /^intro/.test(r.what)).length;
  for (let i = 1; i < rows.length; i++) if (/^chant/.test(rows[i - 1].what) && /^intro/.test(rows[i].what) && rows[i].t - rows[i - 1].t < 1150) { ok = false; }
  for (let i = 1; i < rows.length; i++) if (/^intro/.test(rows[i - 1].what) && /ESV|apoc|passage/i.test(rows[i].what) && rows[i].t - rows[i - 1].t < 1150) ok = false;
  const afterIntroChant = rows.some((r, i) => /^chant/.test(r.what) && rows.slice(0, i).some((q) => q.what === "ESV-passage") && false);
  const summary = rows.map((r) => (/^chant/.test(r.what) ? "C" : /^intro/.test(r.what) ? "I" : r.what === "ESV-passage" ? "R" : "?")).join("");
  console.log(date, "| clips", rows.length, "| order", summary, "| intros", intros, "| browser voice:", speech.length, "| unavailable:", nones, "| gaps ok:", ok);
  if (speech.length) bad++;
}
console.log(bad ? "BROWSER VOICE USED" : "no browser voice");
ws.close(); chrome.kill(); process.exit(0);
