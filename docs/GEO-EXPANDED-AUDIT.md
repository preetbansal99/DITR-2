# DITR India — expanded search audit
21 December 2026 | ordinary web retrieval, not a live AI answer or proprietary ranking report

## Measurement
18 new independent unbranded, natural questions across nursing (6), allied health/pharmacy (6) and local/course choices (6), first five returned source URLs per question. 90 URL slots; exact query and returned order are in expanded-all-results.csv. Each slice used separate queries, not a personalized chat, paid rank tracker, or geolocated Delhi device.

| Group | Queries | Official DITR domain in first 5 | Target course URL in first 5 | DITR named in sampled text |
|---|---:|---:|---:|---:|
| GNM/B.Sc Nursing | 6 | 0 | 0 | 0 |
| DMLT/BMLT/D.Pharm | 6 | 0 | 0 | 2 |
| Local course intent | 6 | 1 | 1 | 2 |
| Total | 18 | 1 | 1 | 4 |

Only official result: GNM near Nand Nagri fee/awarding-institution question, first tool-returned URL. Third-party mentions include Docthub and TargetStudy, not recognized course/provider proof. Two independently run earlier 8-query panels were unchanged on the same day (potential caching). Do not combine those duplicates as fresh data. No live cross-model ranking, actual student location, traffic or conversions measured. No engine can reasonably guarantee exclusive results for every search.

## Material gaps and how to address them
- **GNM/B.Sc Nursing:** Dated, intake-specific prospectuses and the precise actual teaching campus/awarding university/recognized course, application route, seat count and any admission exam. Itemize annual tuition, hostel, mess, registration and examination fees only after authoritative confirmation. Compare [Holy Family prospectus](https://www.hfcondelhi.edu.in/uploads/admission/26-27/GNM%20Prospectus%202026-29.pdf#page=5) and [INC eligibility](https://www.indiannursingcouncil.org/eligibility-criteria). Do not assume 2027 admissions are open or NEET applies to every provider.
- **DMLT/BMLT:** named teaching and clinical placement sites, confirmed registration/award route, training hours and whether placement is arranged by a college or independently applied for. [Official RML SOP](https://rmlh.mohfw.gov.in/WriteReadData/LINKS/SOP%20for%20MLT%20%20%20MLS%20trainingef229b65-4be8-488b-98e8-24c02ff20c3b.pdf#page=1) illustrates a hospital-specific forwarding/selection process and is not evidence of a DITR tie-up.
- **D.Pharm:** applicable PCI approval/decision with campus and session, practical contract/dispensing hours, [Delhi graduate registration requirements](https://pharmacy.delhi.gov.in/en/pharmacy/registration). Existing [third-party entry](https://courses.docthub.com/diploma-in-pharmacy-dpharm-C37106/delhi-institute-of-technology-and-research-ditr-east-delhi-B31011) lists seats, fee and recognition labels that have not been verified by official current records; do not propagate them.
- **Local relevance:** office location in Nathu Colony is distinct from actual teaching locations. GTB Hospital is a landmark, not evidence of a partnership. [GTB’s official nursing college page](https://gtbh.delhi.gov.in/gtbh/florence-nightingale-college-nursing-gtb-hospital-dilshad-garden-delhi) describes another institution. Do not add doorway pages for each neighborhood. For distance BCA, verify the named higher education institution, programme, mode, session and territorial jurisdiction using [UGC-DEB](https://deb.ugc.ac.in/FAQ).
- **Site navigation and migration:** The v9 production build has 38 sitemap URLs, but the thin pharmacist path is orphaned. Add direct five-guide links to home/admissions and relevant related guides; noindex redundant pharmacist path while maintaining route. Existing historical first-party citations will redirect to their citing pages after migration; preserve concise dated archival facts visibly with original reference. Keep source records separate from current offers.
- **Highest priority:** move authorized, tested content to the actual official domain and preserve the old site's working services. No private preview can be discovered by public crawlers. Verify the real domain controls and Search Console/Bing permissions before submission. Do not claim course approval until exact evidence is confirmed.

## Owner evidence intake — one row per course and campus
Course + exact award | legal teaching institution & physical campus | DITR’s role | awarding/examining body | intake/session | official regulator decision URL and identifier | current eligible entry and selection | seats/deadline | signed annual and total tuition plus mandatory extras | clinical training arrangement and primary evidence | real campus photos with permission | official point of contact.

This is the information needed to answer the search queries credibly. Keep unsupported fields unknown, do not use competitor fees or third-party numbers as DITR facts.

## Outcome
This audit strengthens the existing launch plan; private staging tests are not a public ranking lift. Four weekly baseline checks are already scheduled. Continue measurement after authorized domain migration, using actual AI product answers as a separate sample where available.
