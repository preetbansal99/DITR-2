# DITR India: content and route mapping

**21 December extension:** the 69-entry base described below is preserved, not the final inventory. See the build README and `academic-live.json` for 155 indexed routes including 79 child options, `journal-latest.json` for the 31st journal article, and `institution-live.json` / `media-provenance.json` for updated first-party institutional records and image provenance.

Source of identity and menu: [DITR India](https://ditrindia.com/), [source URL index](https://github.com/preetbansal99/Ditr-data/blob/main/ditr_data/index.json). Source text/curriculum: owner's 16 December 2026 consolidated partial capture and course-text/blog-listing supplements. This portfolio is the real institute website catalogue, not the separate Nursepaper lecture product. Source hierarchy and URL identity are retained. Confirm live admissions details with the institute.

| Reference page/template | DITR counterpart | What can be truthfully shown |
| --- | --- | --- |
| Home | Home | Delhi Institute of Technology & Research; five catalogue sections. Use catalogue figures as directory counts only, not intake, users or success metrics. |
| Programs | Programme directory | Nursing, Paramedical, Pharmacy, Distance Courses, Other Courses, in original order. |
| Five individual program pages | Five area detail pages | Same navigation pattern; each lists its sourced programme titles and original hierarchy. Paramedical has Diploma, Bachelor, Master; Distance Courses has UG and PG; Other Courses has nested pathways. |
| Individual programme (useful DITR extension) | Detail based on actual slug | Directory breadcrumb, source link, programme title and existing period tables where available. Distinct original URLs preserved (including variants of PGDCA); a directory record is not a guarantee of current intake. |
| Method | How to explore and apply | Concrete student steps: choose an area; inspect programmes and any available curriculum; ask the institute for current requirements; proceed to the official admissions page. These are navigation instructions, not fabricated teaching procedures or guarantees. |
| Faculty | Fields of expertise / subject guides | Route/layout can remain equivalent, but use catalogue-backed fields. No identifiable faculty, instructor profiles, student case studies, quotes, lab access, accreditations or faculty credentials verified for publication. |
| Journal + article detail | Journal archive + DITR guides | 30 original listing titles, attributed links and displayed dates. The archive captured full page snapshots for 13; article body not republished in JSON. Editorial guides must be original, labelled, and not represented as complete original text. |
| Admissions | Admissions guidance | Link to the official DITR application. Do not claim an application or appointment has been submitted, or that admissions are currently open, unless a real authorized backend or institute confirms. |
| Contact (also linked from “I am a student”) | Official contact | Use verified first-party contact route. No invented phone, address, student portal, email, form receipt or response-time SLA. |
| Other individual reference routes | Analogous verified content only | Ask the reference inventory agent for the final page list. Do not introduce nonexistent programmes, people, pricing plans, seats or physical visits. |

## Data contract
- `source/ditr-content.json`: institution, categories, courses, journal and sources. Copy into the distributable static assets as needed. Original course slug, original URL, original hierarchy and capture status make provenance auditable.
- 69 distinct course-menu URLs in 5 groups (5 nursing, 20 paramedical, 2 pharmacy, 15 distance, 27 other). These include variant names and one umbrella IT navigation item: never label 69 as the number of unique qualifications.
- 31/69 source course bodies captured; 36 not captured and 2 empty in the legacy index. The secondary text-only material includes indexed excerpts, not a current authenticated admissions record. Missing curricula should be left blank, not inferred.
- 10 menu URLs have matching period/topic tables; 14 archived routes had accepted coded tables overall (includes 3 alternate URLs and a separate syllabus entry). Details in the North Indian college catalogue are not a national curriculum guarantee.
- Missing/fenced off: recent fees, affiliations or approvals, seats, provisional enrollment, placements, instructor or student identities, endorsements, exact contact hours, operational forms, and unsanitized photo archives. The preview can hand off to the public institute in all cases.
