# DITR-2 — DITR Institute website

Standalone public-source prototype exported from the owner's saved DITR site.
Contains the programme catalogue, reference-backed guidance, locally hosted typography,
study library, YouTube embeds, frontend source, data and documentation. No functioning
student authentication, payment, admissions submission, or database is provided.

## Run locally

Requires Python 3.10+ and a browser; no paid service or package install.

```sh
python3 -B source/build.py
python3 -m http.server 8000 --directory dist
```

Open http://localhost:8000. This local build is noindex and uses the ordinary
YouTube player. The output directory is generated, not committed.
See project_brain.md for architecture and project decisions.

## Export boundaries

The complete original source and private preview are retained in the owner's private backup.
This public export omits hosting identity, private preview builds and video demo, internal
QA screenshots, and photo-study materials intended for the owner's review. Representative
study imagery is substituted. Published source references and the full 155-entry programme
catalogue are preserved. Do not claim that all lecture topics are verified or that this
prototype establishes admissions, affiliation, fees or placement.
