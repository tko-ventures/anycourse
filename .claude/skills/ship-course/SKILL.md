---
name: ship-course
description: Run every check and deploy the site (every subject) as a static site. Use when asked to deploy, publish or ship.
---

# Ship the site

1. `npm run check`. Stop and report if anything fails; do not deploy a failing site.
   It covers every subject: their lessons, pages and routes, and the production build.
   If it says banners are out of date (a title, blurb or lesson count changed), run
   `npm run banners -- <the ones it names>`, look at each PNG, and commit them.
2. `npm run outline`: planned lessons show as "soon" in the app. Mention them to the
   user, per subject.
3. Deploy. `npm run build` writes the production site to `dist/`. In this repo the
   `pages` workflow builds and publishes it to GitHub Pages on every push to `main`, so
   shipping is: commit, push (ask the user first), and watch the `pages` run.
   Any static host works too: upload `dist/`.
4. Verify the live URL: the home page lists every subject, one lesson step of each new
   or changed subject renders, and its glossary (`#/<subject>/glossary`) loads. Its share
   page (`<url>/<subject>/`) opens the subject, and its `og:image` loads.
5. Report the URL and what was checked.
