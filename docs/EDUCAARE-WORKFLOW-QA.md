# DITR-2: workflow / QA ledger

**Source contracts:** [task entry](https://github.com/preetbansal99/my-workflow/blob/c8c80555dc53670bdf2d745e0eefd5c66344d278/.agents/skills/task/SKILL.md), [loop-mode](https://github.com/preetbansal99/my-workflow/blob/c8c80555dc53670bdf2d745e0eefd5c66344d278/.agents/rules/loop-mode.md), [roster](https://github.com/preetbansal99/my-workflow/blob/c8c80555dc53670bdf2d745e0eefd5c66344d278/.agents/skills/agent-manager/SKILL.md), [clone-design](https://github.com/preetbansal99/my-workflow/blob/c8c80555dc53670bdf2d745e0eefd5c66344d278/web/clone_design/AGENTS.md). Kit SHA: `c8c80555dc53670bdf2d745e0eefd5c66344d278`.

## Brief and boundaries
The owner selected Educaare and explicitly requested creation of a separate DITR-2 and to proceed. Redesign the existing v19 DITR programme and learning content, do not substitute the template's claims or turn it into a different admissions service. The target is a private design preview; the public institute domain is out of scope. The separate preview project binding is different from the archived original's. A robots file / noindex directive is not authentication. Hosting visibility and deployment must be checked separately in Sites. Do not claim production readiness or that the actual institute changed.

Normal path: home → programme finder → course and learning materials, with browser history intact. Edge paths: unmatched finder queries, unknown programmes, unavailable media, back/reload within a lesson, narrow screens, and reduced motion. Protected: complete academic and marketing evidence, stable canonical paths/aliases, learning data and course-specific factual claims; preserve the existing player behavior in its private context. No new/rehosted video, false affiliations, guaranteed outcomes, pricing, testimonials or invented personal information.

## Roles (personas, not a claim of 15 simultaneous processes)
1. Brain Reader: summarize the current brain and protected decisions.
2. Orchestrator: isolate the new checkout, split scopes and review integrations.
3. Planner: route the reference patterns onto DITR content and existing route families.
4. Senior Reviewer: challenge claims, protected scope and release assumptions.
5. Design Agent: audit reference shell, content hierarchy, breakpoints and motion.
6. Dev Frontend: build homepage, shell, interior and learning skin in disjoint scopes.
7. Dev Backend: assessed as out of scope; the existing static package needs no new API, lead capture, mailer, or worker.
8. Database Agent: assessed as out of scope; preserve the existing catalogues, with no migration or credential requirements.
9. Auth & Security: preserve the owner-only hosting boundary, disallow indexation, examine new external URLs and forms; do not infer authentication from a frontend.
10. Bug Hunter: check missing links/anchors, unexpected external hosts, phone overflow, keyboard menu focus and route persistence.
11. Test Writer: independent static regression utility and explicit source/output assertions.
12. Usage Monitor: no paid dependencies or live student-data testing requested. No load/traffic/quota claims.
13. Code Reviewer: validate actual diff and review high-risk edges independently.
14. Final Auditor: separate implementation from scalar assertions, interaction tests, deployment, and host-visibility evidence.
15. System Monitor: enforce release scope, disjoint edits, bounded fixes and no exogenous changes.

## Five gates
1. Pre-edit brief: identify baseline, expected path, edge case, affected files and invariants; the kit ordinarily requires `go`.
2. Design review: present the reference-informed skin before frontend coding; in this task the owner supplied the named reference and instructed the team to proceed. Do not mislabel this as a separate approval of a later rendered mockup.
3. Implement and test: use disjoint scopes; test both expected and failure states and review raw command outputs, not other workers' reports.
4. Audit: rerun verification on actual built output; update `project_brain.md`; disclose anything untested and separate implemented/locally verified/deployed.
5. Separate release gates: only a private DITR-2 preview is in scope. Do not commit, push, change the original site, run live-data tests, change a shared DB, incur paid costs or promote to the public institute domain without separate approval.

## Evidence instructions
Run `python qa/educaare_regression.py /path/to/v19-private-dist-or-archive /path/to/ditr2/dist` after the isolated build. It compares every old HTML route and its title/description/canonical/robots/structured data, the three published JSON data sets, protected learning payloads, local HTML references, finder entry points, preview-only boundary and external hostname inventory. The review fails on any unexpected added file; `--allow-added exact/path` is available only for individually reviewed intentional additions. Keep the v19 private archive outside the new release. Clinical claims are not revalidated by file checksum. Existing external embeds are not evidence of lecture playback. Check the deployed site separately for real host ACLs, mobile and keyboard flows, asset/font responses and browser history. Hosted private access and pixel/motion parity cannot be proven by the script.

**Not run by this author:** a shared rebuild, deployment, DB or network tests, real student-data tests, actual media playback, field Core Web Vitals or a production release. A later final evidence ledger should give the exact build/test/browser commands and results, plus limitations, without replacing these distinctions.

