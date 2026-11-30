# Status (generated)

Build 2026-11-30 02:14 UTC, commit 5046787

- **Calendar engine (any date, 1583-9999)**: Complete: runs in your browser from the calgen rules of the Tonatsoyts. Rules not yet demonstrated are labelled provisional; every day states whether it is a fast, a feast or neither (Lenten Saturdays and Sundays are not fasts by the owner's ruling; the five-day fasts are confirmed by the printed directories).
- **Hymnal (Krapar Sharagnots + scan supplement)**: 116 verified Krapar sections plus 765 supplement sections from the 1888 Sharagnots (8497 stanzas), each with a button to the printed scan page.
- **English scripture**: Canonical books: ESV, loaded live in your browser from the ACHR website's scripture service (Crossway text under the church's licence; not stored on this site), with the same reading introductions and human-read Crossway audio. If that service is unreachable a link to BibleGateway is shown. Apocrypha (Wisdom, Judith, Baruch, Maccabees, Prayer of Azariah): NRSVCE cached here.
- **Armenian reading text**: Primary: the Armenian Bible (Classical Armenian, 1895 Constantinople edition) from Arak29, matched verse by verse to the readings of the Tonatsoyts. Each reading shows a numbering check against the English (agree / differs / needs review). The Jashots transcription (AI-assisted, from the printed page) stays as a second layer because the lectionary wording sometimes differs from the Bible text.
- **Psalm, Mesedi, Alleluia**: Shown as full verses in Armenian (the Zhamagirk's sung wording where it has one, otherwise Arak29) with the English: the ESV loaded live like the readings, the KJV (public domain) as fallback, and an offline AI translation of the sung wording (labelled) where the text is not a Bible verse. They are placed before the reading each introduces (psalm, first reading, mesedi, second reading, alleluia, gospel). The placement follows the owner's rule of the Jashots order; the Alleluia opening line follows Fr Arshen's Lectionary. Verse matching is automatic: items marked needs review are not confirmed, and an opening that fits several verses shows only the printed opening.
- **Sharagnots text**: Krapar sections: the verified Krapar text. Supplement sections: the typed Unicode edition prepared by Fr Ghevond Ajemian, checked against the printed scan, with word corrections that the scan proved; stanzas without a Unicode counterpart show our own transcription and are labelled 'transcription only, not yet proofread'.
- **AI English translations of hymns**: One English per stanza, never reviewed by a person: 4654 Krapar stanzas show the English published with the Krapar Sharagnots (labelled 'AI translation (Krapar Sharagnots)'); 3964 scan-supplement stanzas carry 'AI translation (Claude)' (shown only where there is no Krapar English).
- **Reading audio**: Hosted in a separate repository.

## AI-generated content
- Hymn English translations: 'AI translation (Krapar Sharagnots)' for Krapar sections, 'AI translation (Claude)' elsewhere; one English per stanza.
- Five non-biblical lections: 'English translation: AI generated'.
- Audio: the short spoken introductions and the Apocrypha passages are AI-generated speech (ElevenLabs); the canonical passages are the human-read ESV recording from Crossway (esv.org), as on achrct.org.
- Jashots page transcription (second layer) and unproofread Sharagnots stanzas: AI-assisted transcription of the printed scans; the printed scan is the source of truth.
- Psalm, Mesedi, Alleluia and reading matching (Armenian verse to English verse, verse to Bible verse, service order) is automatic and is marked 'needs review' where it is not certain.
- Hymn-to-page links and the parts of each day's canon: resolved by rules from the Tonatsoyts and the structure of the Sharagnots; parts filled from generic sections by mode, weekday or season are marked 'to be confirmed'.

## Limitations
- Some calendar rules are provisional or open; about a quarter of the days (24%) have a main reading list that still differs from the reconciled published lists (boundary conventions, a second commemoration on collision days, Lent and Holy Week service readings). Treat the day page as a working reference, not an official ordo.
- Some hymns appointed by the Tonatsoyts link only ambiguously or not at all to the Sharagnots; they are labelled.
- Scan highlights are estimates and can be a few lines off.
- This is a draft. Items marked 'needs review' (numbering, Psalm/Mesedi/Alleluia verses, hymn pages, canon parts) are not confirmed; unresolved hymns show no page rather than several.
- Armenian and English verse numbering differ in places (for example in the Psalms, Isaiah, Jeremiah, Daniel, Hosea, Joel). The site shows a numbering badge on every reading; compound citations are not compared segment by segment, and a few verses the ESV omits or numbers differently from the KJV are noted.
- Reading audio: a few Apocrypha passages (four Wisdom readings) have no voiced passage yet; canonical passages use Crossway's recording. About 275 supplement stanzas end in a printed cue that nothing in the hymn completes; their English ends in an ellipsis. The Gospel and Armenian-reading data cover the readings the rules can emit; a few compound or open-ended citations show only part of the passage.
