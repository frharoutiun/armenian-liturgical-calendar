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


---
# owner-decisions/2 (2026-11-29): every review item type is consumable

`schema: "owner-decisions/2"` is v1 plus a `kind` on each decision (default `hymn`, i.e. every v1 decision stays valid). Same envelope (`id`, `source: "owner"`, `timestamp`, optional `ledger_id`, `note`, `overrides_hador`). Validate: `python3 tools/validate_owner_decisions.py`. Convert a review export: `python3 tools/owner_review_to_decisions.py EXPORT.json [--write]` (uses `data/calendar/owner_item_ops.json`).

| kind | scope | choice | engine consumer |
|---|---|---|---|
| `hymn` | `part` + one of `date`, `md`, `eo` (+`weekday`), `comm_key` (engine key) or `comm_text` (Armenian text, normalised by the engine) | `{hymnId}` or `{not_applicable:true}` | R-OWNER-DECISION, last in the hymn pipeline; Hador-named stays unless `overrides_hador` |
| `mode` | `{hymnId}` | `{mode: "ԱՁ".."ԴԿ"}` | catalog load: hymn mode in canon_parts and hymn_index; keeps `mode_prev`, `mode_source: owner`, `mode_evidence` |
| `switch` | `{area:"engine"}` | `{flag, value}` flag from the whitelist in the validator (e.g. `__F10_PYFRI_OFF`, `__F10_NAMES_PROV_ON`, `__F10_COLL_SECOND_ON`, `__F10_DISPSERIES_OFF`, `__F10_EVELIST_OFF`, `__F10_COMPOSED_OFF`, `__F10_AGHNEXT_OFF`, `__F10_MARTSET_OFF`, `__F10_NAMEDOWN_ON` ...) | set at calendar creation unless the process already defines it |
| `fast` | `date` or `eo` (+`weekday`) | `{status: fast|not_fast|feast}` | the day's `fasting` (rule R-OWNER-FAST, `ruleStatus` owner_ruling) |
| `name` | `{armenian}` (label/heading as in the staged names table) | `{english: null}` (Armenian only) or `{english: "text"}` | staged names table lookup |
| `label_role` | `{kind:"barekendan_cross"}` | `{role: "label"|"main"}` | the second main Barekendan of the Cross becomes a label |
| `series_member` | `{part:"jashoo", mode}` | `{hymnId}` | ER-J1 series member of a day mode |

Precedence (unchanged): owner hymn decisions outrank every rule; stated Hador text (linked_exact) outranks them unless the decision says `overrides_hador: true`. Unknown ids/flags/kinds are ignored by the engine and reported by the validator. Kill switch for everything: `globalThis.__F10_OWNER_OFF = true`. Per-item mapping: `output/site_build/REVIEW/ENGINE_MAPPING.md`. Switch flags are process-global (read at resolve time): the engine sets them only when undefined.
