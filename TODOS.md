# TODOs

## Add CI (typecheck + lint) once `server` tooling gap has an owner

**What:** Add `.github/workflows/ci.yml` running typecheck across `shared`,
`client`, `server`, plus lint for `client` (`oxlint` already installed).

**Why:** Catches a broken PR automatically instead of relying on manual
review. Deferred out of the `polish-open-source-readme` repo-hygiene pass
because `server` has zero lint tooling installed and no dedicated typecheck
script — writing CI would have meant deciding that under time pressure
inside an unrelated PR.

**Pros:** Contributor PRs get automatic quality signal; matches "polished
open source project" once in place; `shared` and `client` are already
CI-ready (`shared`'s `build` script is `tsc --noEmit`, `client`'s `build`
runs `tsc -b`).

**Cons:** `server` needs a decision on lint tooling before it can be
included in the same way as `client` — either adopt `oxlint` there too for
consistency, or explicitly accept `server` as typecheck-only in CI. Extra
setup/iteration time to get a GitHub Actions workflow right on first push.

**Context:** Flagged during `/plan-eng-review` on 2026-08-10 (see design
doc `paullacarriere-polish-open-source-readme-design-20260810-113105.md`
in the project's gstack artifacts). File-count/scope check in Step 0 is
what triggered cutting it from the original plan — not a judgment that CI
isn't valuable, just that it didn't belong bundled into a README/docs pass.

**Depends on / blocked by:** A decision on `server`'s lint tooling (adopt
`oxlint` for consistency with `client`, or leave `server` typecheck-only).
Nothing else blocks this — can be picked up independently at any time.
