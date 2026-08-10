# Contributing

Hacker House is a single-maintainer project — there's no formal ownership
model, triage process, or SLA on reviewing PRs yet. Open an issue or PR and
it'll get looked at, but don't expect enterprise-grade process.

## Layout

```
shared/   types + Socket.IO event contract (imported by both sides)
server/   Express + Socket.IO, PTY management, voice tokens, notify hook
client/   React + Vite + PixiJS — the lounge, the room, the minigames
```

See the [README's Layout section](README.md#layout) for more.

## Running checks

There's no automated test suite — these are manual verification scripts
that spin up a real server on a scratch port and exercise it:

```bash
npm run verify --workspace server           # presence / rooms / reconnect
npm run verify:terminal --workspace server  # PTY, owner vs visitor isolation
npm run verify:security --workspace server  # session token / auth regressions
```

Run all three before opening a PR that touches `server/`. If you're
changing terminal or auth behavior, `verify:terminal` and
`verify:security` are not optional.

## PR expectations

- Keep PRs scoped — one change, one PR. This is a small codebase; large
  diffs are harder to review with no CI safety net yet.
- If you touch `server/src/terminal/**` or `server/src/security/**`, say
  so explicitly in the PR description — those are the areas where a bug
  means a forged session token or leaked terminal input, not just a UI
  glitch.
- No automated lint/typecheck runs in CI yet (tracked in
  [TODOS.md](TODOS.md)) — run `npm run build --workspace shared` and
  `npm run build --workspace client` locally before pushing to catch
  type errors.
