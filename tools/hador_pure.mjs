// Runner for engine/hador_pure.mjs.  node tools/hador_pure.mjs OUT.json year [year...]
import { createCalendar } from '../engine/calendar.mjs';
import { createPure } from '../engine/hador_pure.mjs';
import fs from 'node:fs';
const root = new URL('../', import.meta.url);
const cal = await createCalendar({ baseUrl: new URL('engine/', root).href, dataUrl: new URL('data/calendar/', root).href });
const pure = await createPure({ cal }); const out = {};
for (const y of process.argv.slice(3).map(Number)) for (let t = Date.UTC(y, 0, 1); t < Date.UTC(y + 1, 0, 1); t += 864e5) { const iso = new Date(t).toISOString().slice(0, 10); try { out[iso] = pure.resolveDay(iso); } catch (e) { out[iso] = { error: String(e).slice(0, 100) }; } }
fs.writeFileSync(process.argv[2], JSON.stringify(out)); console.log(Object.keys(out).length, 'days');
