---
name: ground-truth
description: Set up empirical fact-checking for a course: a lab to test behaviour, and names/defaults dumped from the real system into content/facts for npm run facts. Use when starting a course on a real system, or when facts need verifying.
---

# Ground truth

Read `docs/GROUND-TRUTH.md` first.

1. Identify what lessons will name: settings, CLI flags, commands, API calls, metrics.
   Find where the exact version defines them (binaries, source, generated reference).
2. Write `scripts/dump-<thing>.mjs` that extracts them into
   `content/facts/<system>-<version>.json` as `{ "version": "…", "source": "…", "names": { "<name>": { "default": "…" } } }`.
   Prefer running the real artefact (e.g. a Docker image) over scraping docs.
3. Configure `facts` in `content/topic.js` (source, pattern, allow, ignore) and run
   `npm run facts` until it reports only true unknowns; add right-but-undumped names to `allow`.
4. If the system can run locally, add `lab/` with a Docker Compose file and a README
   listing experiments that worked (command + output). Use private names and ports;
   clean up what experiments create.
5. Report what is now checked automatically and what still relies on documentation.
