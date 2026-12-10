# ADR-0004 — Develop on origin; upstream frozen until cutover

- **Status:** Accepted
- **Date:** 2026-12-10
- **Supersedes:** none
- **References:** [`../AGENTS.md`](../AGENTS.md) §8,
  [`../MIGRATION_PATH.md`](../MIGRATION_PATH.md) §0.1,
  [`../REFRESH_PLAN.md`](../REFRESH_PLAN.md) Stage 5

## Context

`origin` is the maintainer fork (`jsbrittain/GRAPEVNE`); `upstream` is
`kraemer-lab/GRAPEVNE`. Upstream `main` has not moved since the Electron 37
merge, while the reset will make large, breaking changes. Merging partial work
upstream would expose a half-finished design and complicate review.

## Decision

- **Develop and test on `origin`.** Feature branches, CI, post-build tests and
  release candidates run there.
- **`upstream` is read-only/frozen.** Do not push, open PRs, or merge upstream
  during the reset.
- Use `origin/main` as the single integration branch. Feature branches are
  created on `origin` and merge back into `origin/main`; nothing touches
  upstream.
- Tag `c5ba14b` as `legacy-pre-reset` before the first reset merge.
- Do not merge upstream bot PRs; cherry-pick only security fixes needed for the
  reset.
- At cutover: sync upstream on a clean branch, run the full multi-OS suite, then
  open upstream PR(s) from the accepted origin state.

## Consequences

**Positive**

- The reset can move quickly without upstream review churn.
- Broken intermediate states do not affect upstream users.
- The final upstream PR can be curated and tested from a known-good state.

**Negative / costs**

- Upstream issues/PRs remain untouched and may drift.
- The cutover may require conflict resolution.
- Release badges/URLs point at upstream until cutover.

## Follow-up

- Tag `legacy-pre-reset`.
- Verify origin CI and post-build workflows.
- Keep a cutover checklist in `REFRESH_PLAN.md` Stage 5.
