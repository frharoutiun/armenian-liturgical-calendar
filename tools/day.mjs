// Terminal view of one or more days: observance, fasting, readings (with Jashots pages), canon parts and appointed hymns (with Sharagnots pages).
//   node tools/day.mjs 2026-11-29            one day
//   node tools/day.mjs 2026-11-29 2026-12-05 a range (inclusive)
//   node tools/day.mjs                       today (America/New_York)
//   add --hymns | --readings to show only one of the two, --json for the raw record
// Local only. Prints what the engine resolves; page numbers are PDF pages of the Jashots (Chashots Girk) and Sharagnots scans.
import { createCalendar } from '../engine/calendar.mjs';
const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const dates = args.filter((a) => /^\d{4}-\d{2}-\d{2}$/.test(a));
const ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
if (!dates.length) dates.push(ny);
const days = [];
for (let d = new Date(dates[0] + 'T00:00:00Z'), end = new Date((dates[1] || dates[0]) + 'T00:00:00Z'); d <= end; d = new Date(d.getTime() + 864e5)) days.push(d.toISOString().slice(0, 10));
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const only = flag('--hymns') ? 'hymns' : flag('--readings') ? 'readings' : null;
const pg = (a) => (a && a.length ? (a.length > 1 ? a[0] + '-' + a[a.length - 1] : a[0]) : '?');
for (const iso of days) {
  const r = cal.resolveDay(iso);
  if (flag('--json')) { console.log(JSON.stringify(r, null, 1)); continue; }
  const main = (r.commemorations || []).find((c) => c.role === 'main') || (r.commemorations || [])[0] || {};
  console.log('\n' + '='.repeat(78) + '\n' + iso + ' ' + r.weekday + '  ' + (main.english || '') + (main.armenian ? '   ' + main.armenian : ''));
  console.log('Tone: ' + (r.mode && r.mode.armenian) + '   Fasting: ' + ((r.fasting && r.fasting.label) || '?') + (r.fasting && r.fasting.name ? ' (' + r.fasting.name + ')' : '') + '   Status: ' + r.status + (r.provisional ? ' (provisional)' : ''));
  for (const c of (r.commemorations || []).filter((c) => c !== main)) console.log('  also: ' + (c.english || c.armenian) + (c.role ? ' [' + c.role + ']' : ''));
  if (only !== 'hymns') {
    console.log('\nREADINGS');
    if (!(r.readings || []).length) console.log('  (none)');
    for (const rd of r.readings || []) {
      const ch = (rd.jashots && rd.jashots.chains) || [];
      const pages = ch.map((c) => pg(c.pdf_pages)).join(' / ');
      console.log('  ' + (rd.service && rd.service.class === 'jashoo' ? '[Liturgy] ' : '[other]   ') + (rd.kind || '').padEnd(9) + (rd.citationEn || rd.verbatimArmenian) + '   Jashots p.' + (pages || 'none') + (rd.needsPageCheck ? '  (check page)' : ''));
    }
    for (const rd of r.secondaryReadings || []) console.log('  [secondary] ' + (rd.citationEn || rd.verbatimArmenian));
  }
  if (only !== 'readings') {
    console.log('\nCANON, part by part (Sharagnots)');
    for (const p of (r.canon && r.canon.parts) || []) {
      console.log('  ' + p.label + ' [' + p.status + (p.source ? ', ' + p.source : '') + ']');
      for (const h of p.hymns || []) console.log('      p.' + pg(h.pagesAll || [h.page]) + '  ' + (h.mode || '') + '  ' + String(h.incipit || '').replace(/\s+/g, ' ') + (h.confidence != null && h.confidence < 0.6 ? '   (confidence ' + h.confidence + ')' : ''));
    }
    const hs = r.hymns || [];
    if (hs.length) {
      console.log('\nHYMNS NAMED BY THE TONATSOYTS');
      for (const h of hs) {
        const x = h.resolved;
        console.log('  ' + (h.type || '').padEnd(14) + (h.mode || '').padEnd(5) + (h.incipit || '') + '  ->  ' + (x ? 'p.' + pg(x.pagesAll || [x.page]) + ' (' + h.status + (x.confidence != null ? ', ' + x.confidence : '') + ')' : h.status + (h.candidates && h.candidates.length ? ', ' + h.candidates.length + ' candidates' : '')));
      }
    }
  }
  if ((r.unresolved || []).length) console.log('\nUNRESOLVED: ' + r.unresolved.map((u) => u.reason || u.rule || JSON.stringify(u)).join('; '));
}
