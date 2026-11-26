# year_overlays

`<year>.json` = the confident printed picks of that year's Օրացոյց, written by `tools/year_scrub.py` (deterministic, no AI). `index.json` lists the years the engine loads. No overlay is shipped by default: the engine is unchanged until one is written.
Use: `python3 tools/year_scrub.py --year 2027 --pdf "Oracuyc 2027.pdf"`; kill switch `__F10_SCRUB_OFF`; review list inside the overlay (`review`).
