# Tests

```sh
npm test                 # everything (node:test + fast-check)
node --test test/bugs    # one folder
```

- `arb.mjs`: shared fast-check generators for nodes, links and scenes, built with
  `engine/kit.js` so they produce what lessons produce.
- `bugs/`: one property per bug ever fixed (ledger in `bugs/LEDGER.md`). Each test names
  its bug id and would have failed before the fix.
- `fixtures/`: the sample site (`content/site.js`) with its one subject, "Caching"
  (`content/caching/subject.js`), and that subject's lesson `why-cache`, a frozen copy of
  the content the repo ships with. The tests run on it (`tempRepo()` in `support.mjs` and
  `bugs/harness.mjs` installs it in the temp copy) and never read the repo's `content/`,
  so they pass on any site, whatever subjects it holds (B54).
- Generated outlines (`bugs/gen.mjs` `outlineArb`, `invariants/outline.test.mjs`) are sites
  of 1–3 subjects whose lesson and module ids repeat across subjects, as the subject model
  allows; the harness names a lesson `<subject>/<lesson>`, as the scripts do.
- `invariants/`: properties the code relies on without saying so, each either proved
  (exhaustively over a finite domain, or by an SMT solver over a model of the code) or
  checked by random search; see `docs/INVARIANTS.md`.

Tests that need a browser (rendering, the app) use `test/browser.mjs` and are skipped
when no Chromium-based browser is found.
