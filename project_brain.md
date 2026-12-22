# DITR-2 project brain

**Living source of truth for the separate DITR-2 Educaare-inspired prototype.**

Forked from DITR India v19 (commit f3d353a679b70191b42be6d803c3b266b8e9c246); the original site is not modified. This alternative deliberately changes visual language to the Educaare education-template reference while retaining truthful DITR data, routes, learning player safeguards and private-preview policy.

 Update this document after each substantive implementation, decision, accepted design change, verification result, or discovered blocker. Read it before editing; older decisions remain as history and can be superseded only by an explicit user decision. Do not invent evidence. Latest instruction: 22 December 2026 (owner).

## 1. Goal and scope

One DITR India brand with a professional editorial institute site and a learning workspace. The original programme catalogue and admissions guidance remain separate from study materials. The owner wants portable source, independently hostable static output now and optional Supabase/Vercel integration later, zero additional paid service cost, and frontend-first iteration. Do not invent activation of authentication, payment, admissions or CRM functionality. DITR Flow is separate from this repository.

## 2. Protected project rules

1. **Never remove the old YouTube crop mode from this project.** Owner explicitly reaffirmed this on 22 December 2026: keep the legacy cropped YouTube frame. The latest private prototype decision is crop-only, no full-frame toggle or automatic native-frame fallback in the owner-preview player. Keep the historical framing behavior and regression tests through all later style or playback changes, rather than silently reverting it. It is an owner-private visual experiment, not a compliant YouTube public-production player: the top/bottom native UI and some image content can be clipped. The separate production build deliberately remains uncropped and retains native-player fallback. Do not ship the preview marker publicly or imply endorsement/compliance. The direct-file player is the supported alternative for the exact floating in-video control layout with authorized MP4s.
2. Historical v19 design baseline (superseded for DITR-2 visual styling only): local official logo, Jost display type, Inter body, Martian Mono metadata; cobalt `#0d6adc`, navy `#010916`, paper `#f7f7f7`, pale `#eef1f5`. The institute's scroll and cursor effects, reveal geometry, duration, hover effects, mobile behavior and reduced-motion support must not silently regress. Use `project_design_brain.md` for specifics.
3. Preserve learning structure: Courses → course → year → semester where the official curriculum uses it → subject → ordered unit → lecture and books. GNM remains annual; B.Sc Nursing semesters; DMLT/BMLT distinct diploma/degree stages under one route; D.Pharm Parts I/II. Subject overview before units; keep books linked by year/subject context and existing deep links.
4. Preserve lecture and resource IDs, source URLs, titles, notes, book links and verified coverage evidence unless explicitly correcting them. Do not treat metadata as full-syllabus or actual playback proof. No uploading or rehosting third-party videos without rights. Existing videos are YouTube embeds; direct-file hosting is an explicit future decision.
5. Keep the user-facing pages minimal. No redundant demo menus. Actual marketing pages remain readable and navigable without JavaScript; learning is a browser-only SPA with no login/database currently. No autoplay on navigation. No fictitious admissions, accreditation, fees, job guarantees or data collection. Keep source ownership and licensing clear.
6. Preserve private preview access. Do not publish publicly, change official domain, submit indexing, or alter official admission/payment/legal services without an explicit instruction. Production staging is separate. No private demo should be exported to public serving.
7. **Navigation fidelity:** Every valid page, filter and learning selection must be reloadable from its URL. Browser Back/Forward follows the actual entry history, never a fixed parent or home route; save previous scroll per entry where possible. Historic aliases replace only their own transient entry and retain query/fragment. No autoplay on history restore. Cover every emitted route in a data-driven check and browser-test representative flows.
8. Tests and independent review before publishing. State exactly what was verified, mocked, untested, or failed. Save source and build, record version and caveats here.

## 3. Directory map and current architecture

- `source/build.py` builds the institute HTML pages and links to Student learning; `source/seo.py` implements factual metadata, canonical tags, page eligibility, and sitemap. `source/site.css`, `source/site.js` are institute visual/motion system. `source/ditr-content.json`, `academic-live.json`, `geo-course-facts.json`, `search-intent-*.json` and research sidecars store content/provenance. `source/media`, `source/fonts` → local assets.
- `source/learning_build.py` copies the browser-only study workspace into `dist/learn/`; owner-preview HTML gains the private crop marker. `source/learning/index.html`, `app.js`, `free-library.js` and `free-library-data.js` define study routes and resource data; course aliases and playlists preserve old bookmarks. `learning-brand.css`, `learning-scroll.js`, `learning-scroll.css` define DITR theme and motion; `youtube.js`, `cinema-player.js` implement the player with documented IFrame API. The private crop gate is a build marker, not authentication by itself; Sites owner-only access is required. Do not expose source or preview as proof of public crawl visibility.
- `source/learning/player-preview/` is a separate native direct-file prototype, not a course record. The original silent 24-second sample is an animation of our illustrative media. Local-file chooser uses Blob URLs without upload. Production excludes this directory. No lecture MP4s have been copied into storage.
- `docs/DITR-UNIFIED-LEARNING.md`: historical design and implementation, data preservation, test boundaries. `docs/learning/` contains course coverage audits and regression tests. `docs/ALL-COURSE-SEARCH-INTENT.md`, other GEO/SEO reports and search data are authoritative research evidence, not live ranking guarantees. `docs/geo-redirect-proposals.json` is proposal only.
- `qa/`: static site validation, SEO, catalogue, media checks, independent route comparison, cinema/native player tests. `qa/all_learning_history.cjs` exercises route history in a DOM mock; `qa/all_static_history.py` checks every generated HTML route via HTTP HEAD handler and graph. `source/hero-photo-provenance.json` sources/licensing of representative actual photograph. `dist/` is generated; edit source and rebuild.

## 4. Build and validation commands

```sh
python3 -B source/build.py
python3 -m http.server 8000 --directory dist
python3 -B qa/seo_check.py
python3 -B qa/catalogue_check.py
python3 -B qa/no_external_navigation.py
python3 -B qa/original_media_check.py
python3 -B qa/research_check.py
node --test docs/learning/*.test.cjs qa/learning_cinema.cjs qa/native_file_player.cjs qa/learning_selection_history.cjs qa/marketing_history.cjs
node qa/all_learning_history.cjs
python3 -B qa/all_static_history.py dist
```

Separate production migration staging (never overwrite `dist`):

```sh
python3 -B source/build.py --production-domain https://ditrindia.com --output-dir ../ditr-production-staging --migration-manifest docs/geo-redirect-proposals.json
python3 -B qa/seo_check.py ../ditr-production-staging --production
```

Verify 37 index-eligible sitemap entries, all reachable. Private build remains noindex and robots-disallowed. Production must exclude the private native demo and crop feature activation. Independent coverage/route comparison: `qa/learning_routes.cjs` needs the old Nursepaper baseline and built learning path. Do not run local tooling against actual user data or accounts for a demo.

## 5. Verified baseline and limitations

- Marketing: 155 programme entries across five fields (not 155 distinct degrees), 76 parent guides with 114 sourced answers, 79 option pages with unique metadata, 31 journal entries, 37 production sitemap routes. 133 observed Google Trends query rows, not absolute search volume. Official domain has not migrated.
- Learning: 852 resource rows, 736 distinct numbered units, 830 unit/overview paths, 1,767 distinct valid YouTube IDs, 2,624 video placements, 51 book entries, 12 local sample PDFs. 1,951 tested legacy hash routes. Some units have incomplete or unverified coverage; videos are third-party remote sources. These are catalogue counts, not verified users, completed syllabus, or current playability claims.
- v14 actual browser showed YouTube metadata/durations and in-frame shell; samples stalled at 0:00 in cloud. The standard fallback mounted (v14). Ordinary YouTube controls and branding may render. Legacy crop can remove parts of instruction/attribution and cannot be guaranteed to remove all YouTube UI. Direct HTML5 v15 sample verified actual time advancing, pause, seek, 1.5× and fullscreen in desktop cloud Chrome; iOS hardware playback unverified.

## 6. Version history / decisions

| Date | Version | What changed | Verified status / source |
|---|---|---|---|
| 21 Dec 2026 | v12 | Full catalogue SEO, search-intent answers and separate production crawl policy. | `4081b410bdf5099ec56c415e3425f1804f421af2`, deployed owner-private. |
| 22 Dec 2026 | v13 | Merged original Nursepaper learning into DITR Institute under `/learn/`; shared brand and hierarchy. | `ef0836208ad78d426d1954ea0a6818a9c95409e8`, deployed; 14 tests + route and SEO checks. |
| 22 Dec 2026 | v14 | Dark cinema surround and adjacent transport with timeline, speed, fullscreen, manual play; institute-style scroll reveals. | `40b057def2d441047ae82cbbd507656407266070`, deployed; 24 tests; actual YouTube playback stalled in cloud. |
| 22 Dec 2026 | v15 | Exact reference-inspired native player in `/learn/player-preview/` and local-file picker. | `c99b09835caa38d216873c457fdbda9dc932d1d9`, deployed; 30 tests; actual native sample playback verified. |
| 22 Dec 2026 | v16 | Owner requires legacy cropped YouTube frame preserved, cropped-only private mode without normal fallback; new living project brain. | 33 tests passed; private browser confirmed actual 2× iframe height, clipped frame, duration, provider credit and no fallback/toggle; streaming not verified. Production 37 sitemap URLs and 1,951 study routes preserved. Private deployment `f50edcea6d009af1ae3337034fd8264d672506f1`. |
| 22 Dec 2026 | v17 | Owner requested removal of the oversized source/title row below the cropped frame; credit shortened and placed beside the lecture title, not inside the black frame. Crop, player controls, no fallback in preview, and existing motion unchanged. | 33 tests passed plus private SEO/catalogue/link checks. Browser confirmed 2× crop, no footer credit row, and compact credit beside title. `94a64a3e48cb7a1ffcc5083c41efe1e54832a8fe` deployed. |
| 22 Dec 2026 | v18 release candidate | URL-backed lecture, book search, programme and semester/year selection; exact browser Back/Forward/refresh; preserve filter query/fragment through old aliases; Pharmacy pathways connected. Owner also requested DITR-only large hero wordmark and authentic relevant imagery. Replaced generated hero with representative public-domain NCI photograph, visibly credited as not DITR premises. | 41 Node tests, 1,951 legacy routes × back/forward/refresh simulation, 2,334 selectable lecture-route restorations; all physical private/public staged HTML checked. Real browser checked representative marketing, learning, alias and hero flows. Crop and catalogue unchanged. |

| 22 Dec 2026 | v19 release candidate | Reworked institute catalogue and all five field pages; cobalt compact masthead, direct field links, native grouped disclosures, URL search/filter with result counts and reset, parent-linked options; all 155 individual guides use concise cover, breadcrumbs, anchored editorial chapters, overview/verified-reference facts, curriculum, entry routes, careers, FAQ and related programmes. | 43 Node regression tests; all 161 catalogue/field/detail pages independently compared with v18 for exact metadata, original routes, facts and links; 155 entries and 114 Q&As preserved; 220 private and 217 production physical HTML checks, 37 production sitemap URLs. Desktop browser confirmed filter, zero results/reset, guide, curriculum anchor, reload and exact Back. Learning data, private crop and original home motion unchanged. |

## 7. Next steps

- Await user-supplied GNM research JSON/authorized direct lecture source list before editing coverage or migrating videos. Do not mark completeness without checking units.
- If DITR later owns direct playback files, integrate native overlay player with stable lecture IDs, server-controlled metadata, and permissioned URLs. Deliberately choose provider, access, bandwidth and cost constraints first.
- Move to official domain only after actual current admissions/fee/authorization proof and hosting migration review; preserve redirects and all original services.
- Maintain this brain, test player framing and playback on user's iPhone/desktop, and record new user decisions with reason, previous approach, approved option, date, source and observed verification results.

### DITR-2 / interior visual pass
- The Educaare-style ivory split masthead is used on 155 programme records, six directory/field pages and 40 other guide, information, legal and journal pages. Headings retain their original case. Catalogue fields are ordinary, directly linkable tabs; search/filter controls and numbered chapter fragments remain available.
- Changed `source/educaare-interiors.css` and the interior, catalogue and guide masthead templates in `source/build.py`. No changes to the learner, crawl policy, course data, admission claims or production domain.
- Isolated build: programme-directory and SEO audits passed. Catalogue audit found 155 distinct programme pages and zero broken local references. Independent checks confirmed every generated masthead had one h1, and all 405 local masthead links and all course chapter anchors resolved. This is an HTML/route check, not an assertion of on-device visual parity.

## DITR-2 v1 — 22 December 2026

Separate Educaare-inspired instance. Site manifest is unique to DITR-2; v19 original remains untouched and was independently verified clean at f3d353a679b70191b42be6d803c3b266b8e9c246. Reference analyst retrieved all 42 public reference pages; design reproduced with our own templates, DITR media and source-qualified content. The reference's invented university-specific research, testimonials, events and dates are deliberately replaced with real DITR guidance. No public release, account/database/auth, live admissions or paid service introduced.

- Shell: two-level desktop navigation, official logo, internal Search, native All pages disclosure, accessible menu, footer; self-hosted Roboto/Roboto Condensed OFL font files. CSS and JS layer: `source/educaare-shell.css`, `source/educaare-shell.js`.
- Home: local photo with provenance and explicit representative credit, notice pause, announcement band, journal and learning carousels, working field/admission picture selectors, programme rows, CTA, editorial gallery, smooth scroll and reduced-motion accommodations. `source/educaare-home.css` and `source/educaare-home.js`.
- Interiors: ivory split mastheads, condensed title type, crimson active indicators, programme tabs, sections and chapter anchors, all 155 detail pages. `source/educaare-interiors.css`.
- Learning: only theme stylesheet and index markup changed; video JS, exact crop CSS tail and data untouched. Prior privacy rule stands: experimental crop is only activated for owner-private builds. Public staging is uncropped (not deployed).
- Workflow: six GPT-6.2 Astra Ultra workers covered the 15-role loop in waves; brain, planning, design, front-end implementation, backend/database/auth scope review, test writing, security, bug/independent code review, final audit and monitoring. Design review corrected breakpoints, heading hierarchy, no-JS picture selectors and menu focus. See `docs/EDUCAARE-WORKFLOW-QA.md`, `qa/EDUCAARE-REFERENCE.md`, and `qa/educaare_regression.py`.
- Verification: 220 private HTML / 217 separate production staging, 155 identical catalogue records, 51 unchanged learning files, 11,569 local references in independent regression with zero errors, 114 Q&As, 37 production sitemap URLs, 43 automated tests, 1,951 legacy paths and 2,334 selected lecture route restorations simulated. Browser confirmed desktop hero layout and fonts, carousel advance, field image swap, search filter, GNM guide, study year navigation, keyboard menu Escape, exact filtered Back/reload, header/footer home navigation. No mobile device viewport or streaming playback claim; CSS responsive behavior and route simulations checked. Public official website unchanged.
