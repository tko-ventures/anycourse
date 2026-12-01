---
name: ship-course
description: Run every check and deploy the course as a static site. Use when asked to deploy, publish or ship.
---

# Ship the course

1. `npm run check`. Stop and report if anything fails; do not deploy a failing course.
2. `npm run outline`: planned lessons show as "soon" in the app. Mention them to the user.
3. Deploy. `npm run build` writes the production site to `dist/`. In this repo the
   `pages` workflow builds and publishes it to GitHub Pages on every push to `main`, so
   shipping is: commit, push (ask the user first), and watch the `pages` run.
   Any static host works too: upload `dist/`.
4. Verify the live URL: the home page loads, one lesson step renders, a page loads.
5. Report the URL and what was checked.
