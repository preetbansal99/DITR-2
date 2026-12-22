# DITR India: unified institute and learning site

## Scope and source preservation

- Institute baseline: source commit `4081b410bdf5099ec56c415e3425f1804f421af2`, v12. All programme URLs, SEO/answer evidence, maps, journal and admission guidance remain separate from the study workspace.
- Study baseline: Nursepaper v36 source commit `ed10de3cbec20283833ead33388aa5723fdaba3f`. Browser-only app at `/learn/`, with original data, notes, books, video URLs and study hierarchy. No new database, accounts, or claims of curated syllabus completeness. Videos are served by YouTube, not DITR. Original study metadata may contain links that require verification. Old site retained as a rollback point, not deleted.
- Shared brand: DITR official logo, original locally bundled typography, institute colour palette, imagery and restrained motion. Dedicated learning stylesheet/JS avoids interfering with marketing-page navigation or SEO. The same-origin links connect programme guides to the correct learning course and the learning header to the institute homepage.
- Current v36 video baseline is native click-to-load, no autoplay and no extra custom control panel. The old crop selectors remain in source, but v36 no longer activates them. The default frame retains native playback and attribution and should not claim verified video playback or unbranded video.
- Learn UI is intentionally noindex/nofollow, not in public sitemap. Public-domain production builds still need ownership/hosting migration review. Both previews remain owner-private.

## Build and test

Run `python3 -B source/build.py`. Marketing output is `dist/`; study source lives under `source/learning/` and is copied into `dist/learn/`. Deploy the whole `dist/` at a domain root. The student route is `/learn/` (hash routes stay relative).

Run `node --test docs/learning/*.test.cjs` for existing learning regression tests, plus the independent unified-site tests in `qa/`. The institute's static audits intentionally examine marketing HTML/JS; the learning SPA has a separate gate for hash navigation and authorized third-party media/reading links.

## Later backend migration

Keep current catalogue identifiers stable when loading lecture IDs, resource URLs, and books into a database. The current implementation is static and no student logins/payment flows have been added.

## Cinematic player iteration

The DITR learning route adds the institute's 35px/900ms below-fold reveal to course rows, subject steps and book entries. Existing institute motion scripts, learning hero animations and cursor/hover styling are unchanged. The player and lecture controls are excluded from reveal animation. Reduced-motion users and keyboard focus can see content immediately.

The cinematic player uses a dark rounded shell and a distinct, adjacent transport strip inspired by the supplied reference. It does not cover, crop away, disable interaction with, or otherwise hide native YouTube attribution. YouTube controls and branding are subject to the documented IFrame API and [minimum functionality requirements](https://developers.google.com/youtube/terms/required-minimum-functionality). Keep manual playback, and provide native-player fallback if the enhanced controls fail to initialize. No videos are copied to DITR storage.

## Native direct-video preview

`/learn/player-preview/` is a separate owner-private design trial implementing the supplied screenshot's cropped, full-bleed image plus floating in-frame glass controls. It uses a short, silent, original animation of existing DITR illustrative brand assets; no YouTube video has been downloaded or modified. It is a visual/player demonstration, not part of the course syllabus.

The HTML5 runtime works with direct video files provided by DITR or licensed for such use. Browser support for HLS varies; MP4/H.264 is the tested demo format. Existing YouTube records continue to use their official embeds and original study routes. To use the exact native player for a real lesson, provide an authorized direct video URL and attach the native component to that record. The public-domain build excludes the preview directory and demo clip; no private preview is added to the sitemap.

The preview's Open video control opens a local file in-browser using a temporary object URL. No file is sent to a server, and switching or closing revokes the previous object URL. The sample file is silent, 24 seconds, 1280×720 H.264. The original lecture catalogue and site SEO remain unchanged. The design includes overlay play/pause, segmented demo timeline, seek, rate, time and fullscreen; when enhancement cannot load, native browser controls remain available.

## Legacy framing (owner decision, 22 Dec 2026)

The private owner-only preview intentionally restores the legacy 200% centered iframe crop as a visual experiment. The latest owner decision is crop-only in private mode, without a frame switch or automatic standard-player fallback. It is activated by `data-private-crop-preview` emitted only in the private build. Native player attribution can be cut off by this framing, so the shell displays source, creator and title; this does not make the clipped preview compliant with YouTube's required player functionality. A public release must use the ordinary full-size iframe or the authorized direct-file player. A crop control failure remains visible and may require reopening the lecture. No autoplay. No playback success is inferred from loaded metadata. Design/user requirements in `project_brain.md` protect this behavior from accidental deletion in future changes.

Verified desktop browser crop ratio 2.0, overflow hidden and no crop-toggle/standard fallback button; all 33 tests passed. Actual YouTube streaming in the crop preview remains unverified. Native preview and public-domain build metadata remain unchanged.

22 Dec 2026, v17: Removed the repeated source-and-title row from the black player footer at the owner's request. A small creator/YouTube credit now sits in the existing lecture header; empty status rows are hidden. The private legacy crop, control strip and no-fallback behavior are unchanged.

## Navigation and hero revision (v18)

Browser history is now URL-backed for active lecture, expanded study year, book filters/search and catalogue filters; scroll position is stored per history entry. Old valid links are preserved; aliases retain query/fragment and replace only their transient history entry. Refresh restores the same page and selected lecture paused. No hardcoded parent navigation replaces actual browser Back. Static route audits verify physical documents and links; all 1,951 known legacy routes and 2,334 selectable lecture routes exercised in data-driven DOM mock, not every graphical-browser route individually. Representative real desktop browser paths for all four learning course families plus marketing filters, exact selected clip, Back/Forward, books search, B.Sc expansion and legacy query/fragment succeeded. Local file sample and cropped YouTube mode unchanged.

Large homepage wordmark is DITR only. Hero image is a real public-domain NCI representative laboratory photograph by Bill Branson (May 1989), resized/cropped, not a DITR facility. First-party DITR imagery reviewed but no authentic reusable campus/lab photograph could be established. `source/hero-photo-provenance.json` holds source, image hash and context. Original AI illustration remains saved in source for prior demo provenance, not the homepage banner.
