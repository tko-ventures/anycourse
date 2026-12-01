---
name: ship-course
description: Run every check and deploy the course as a static site. Use when asked to deploy, publish or ship.
---

# Ship the course

1. `npm run check`. Stop and report if anything fails; do not deploy a failing course.
2. `npm run outline`: planned lessons show as "soon" in the app. Mention them to the user.
3. Deploy. The site is static: the repo root minus what `.vercelignore` excludes.
   - Vercel: `vercel deploy --prod --yes` (first time: `vercel link`). Confirm the
     project and team with the user before the first production deploy.
   - Any static host works: serve the repo root.
4. Verify the live URL: the home page loads, one lesson step renders, a page loads.
5. Report the URL and what was checked.
