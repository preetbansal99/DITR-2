# DITR SEO/GEO implementation and launch gate

Prepared 21 December 2026. The official domain and owner-only preview are separate. Default build is a private preview: noindex/nofollow, crawler disallow, no production sitemap or canonical/schema. Retain authentication; robots.txt is not access control.

## Reproducible production staging (not deployed)

From the project root, use a non-served destination outside `dist`:

```sh
python -B source/build.py --production-domain https://ditrindia.com --output-dir ../ditr-production-staging --migration-manifest docs/geo-redirect-proposals.json
python -B qa/seo_check.py ../ditr-production-staging --production
python -B qa/no_external_navigation.py ../ditr-production-staging
```

37 canonical pages are eligible for indexing, 164 other content pages are noindex (all remain navigable); 13 legacy aliases and two not-found files are excluded. All 37 sitemap URLs are linked from the homepage through indexable pages; thin pharmacist duplicate remains accessible but noindex. Production includes unique metadata, truthful Organization/WebPage/BreadcrumbList JSON-LD, sitemap and search crawler allowlist; GPTBot and ClaudeBot are excluded by default. Google-Extended has a search-grounding/training tradeoff; review provider policy before changing it. No special markup guarantees recommendations. 120 legacy redirect proposals are review-only: apply exact host-side 301 mappings after confirming the new URLs serve the intended content; resolve the occupational-therapy ambiguity. Keep both original legal URLs and the live admission form outside the production staging output; do not overwrite them. Preserve existing account/payment functionality and do not replace forms with a non-functional guide without owner authorization.

## Launch gate

Confirm institution role, teaching/awarding bodies, current approvals, entry, fee basis and intake before publishing course claims. Review generated/original imagery rights for public reuse. Confirm domain access, export/backup live site, then test both old and new URL HTTP status, 301 redirects, canonical, sitemap, robots, HTTPS, actual 404 and mobile performance before changing DNS/hosting. Submit verified live sitemap to Google Search Console/Bing Webmaster Tools only after launch and owner access. The current preview's content, migration proposals and sitemap do not establish indexation or placement. Consult GEO-LOCAL-LAUNCH.md, GEO-MEASUREMENT.md and geo-baseline.csv for owner steps and benchmark.
