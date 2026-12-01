# Tests

```sh
npm test                 # everything (node:test + fast-check)
node --test test/bugs    # one folder
```

- `arb.mjs`: shared fast-check generators for nodes, links and scenes, built with
  `engine/kit.js` so they produce what lessons produce.
- `bugs/`: one property per bug ever fixed (ledger in `bugs/LEDGER.md`). Each test names
  its bug id and would have failed before the fix.
- `invariants/`: properties the code relies on without saying so, each either proved
  (exhaustively over a finite domain, or by an SMT solver over a model of the code) or
  checked by random search; see `docs/INVARIANTS.md`.

Tests that need a browser (rendering, the app) use `test/browser.mjs` and are skipped
when no Chromium-based browser is found.
