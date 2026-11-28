# owner_decisions.json: schema `owner-decisions/1` (2026-11-29, written by the engine agent first; the review-page agent exports this)

File: `data/calendar/owner_decisions.json` in the site repo. Absent file = no owner decisions (the engine runs as before). Validate with `python3 tools/validate_owner_decisions.py [file]` (exit 0 = valid).

```json
{
  "schema": "owner-decisions/1",
  "exported": "2026-11-29T15:04:05Z",
  "decisions": [
    {
      "id": "OD-0001",                       // unique, stable; the ledger row id it answers is in `ledger_id`
      "ledger_id": "LIVE-2026-12-15-harts",  // optional: JUSTIFICATION_LEDGER.jsonl id
      "scope": {                             // ALL given keys must match; at least one of date / md / eo / comm_key is required
        "part": "harts",                     // required: orhnutyun | harts | metsatsutse | voghormya | der_hergnits | mankunk | jashoo | hampartsi
        "date": "2026-12-15",                //   exact civil date, or
        "md": "12-15",                       //   month-day (every year), or
        "eo": 110,                           //   Easter offset (every year), optionally with
        "weekday": "Fri",                    //   Mon..Sun
        "comm_key": "սրբոցնստեփանոսիհռոմայ"  //   engine armKey prefix of the day's commemoration names (substring match)
      },
      "choice": { "hymnId": "SH808bbaf980" },   // one of: {"hymnId": "SH..."} (a hymn of the catalog, same part)  |  {"not_applicable": true} (the part is not sung that day)
      "overrides_hador": false,              // true = the owner explicitly overrides a Hador-named opening; false/absent = a hymn the Hador names (linked_exact) still wins
      "source": "owner",                     // must be "owner"
      "timestamp": "2026-11-29T15:04:05Z",   // ISO 8601
      "note": "free text, optional"
    }
  ]
}
```

Engine behaviour (`engine/calendar.mjs`, block R-OWNER-DECISION, runs LAST in the hymn pipeline, after the printed overlay, data fixes and every rule):
- A matching decision replaces the part's hymn(s) with the chosen hymn (basis `owner decision <id>`, source `owner`, needsReview false, confidence 1.0).
- Hador text outranks it unless `overrides_hador: true` (then the owner outranks the Hador and the conflict is flagged in the basis).
- If several decisions match, the more specific scope wins (date > eo+weekday > eo > md > comm_key), then the later timestamp.
- Kill switch: `globalThis.__F10_OWNER_OFF = true`. Unknown hymn ids, a hymn of another part, or an invalid file: the decision is ignored (never breaks a day) and `tools/validate_owner_decisions.py` reports it.
- Readings, fasting and names are NOT covered by version 1; they are separate fields (a later `owner-decisions/2` may add `choice.reading`).
