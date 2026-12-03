# Review: `gcp/resource-hierarchy` (Organizations, Folders & Projects)

## 1. Factual & Arithmetic Fixes

- **#step 2 (text vs diagram alignment):**
  - Before: Body said `"blocks production deployments too"` while the diagram showed `Prod Checkout` failing `429` saving PDFs to `Prod Invoices`.
  - After: Updated to `"blocks production saves and deployments too"` so the prose matches the diagram's `Prod Checkout --429--> Prod Invoices` edge.
- **#step 6–7 (project count & copy count math):**
  - Before: Step 6 text said `"updates eight projects and misses the ninth"`, while `analytics-dev` carried tag `copied 9×`. Step 7 showed 4 project cards (`checkout-prod`, `billing-prod`, `checkout-dev`, `analytics-dev`) and labelled `analytics-dev` as `7 more projects` (`4 + 7 = 11` ≠ `9` total projects).
  - After: Step 6 tag fixed to `copied 8×`. Step 7 & Step 8 sublabels updated to `+ 1 more prod` on `billing-prod` (`2 + 1 = 3` prod) and `+ 4 more non-prod` on `analytics-dev` (`2 + 4 = 6` non-prod; `3 + 6 = 9` total projects).
- **#step 7–8 (Organization requirement for Folders):**
  - Before: Step 8 opened with `"Without a top root, an employee can still spin up shadow projects outside every folder."`, implying Folders exist without an Organization root (in GCP, Folders require an Organization node and cannot be created under "No organization").
  - After: Rewrote Step 8 opening to `"Folders require a top-level root, and without one, teams create standalone projects with no central owner."`
- **#step 9 (IAM vs Org Policy inheritance accuracy):**
  - Before: `"Lower allow rules cannot bypass an upper constraint."`
  - After: `"Child IAM grants cannot bypass an upper constraint or deny policy."` (clarifies IAM allow vs Organization Policy constraint / IAM Deny).

## 2. Learnability, Continuity & `changes` Edits

- **#step 3:** Replaced vague opener `"Worse comes next."` with concrete action (`"Next, a developer holding editor access on <code>nimbus-all</code> runs a script that strips old buckets."`) and made the `<span class="term">blast radius</span>` sentence self-contained for the Glossary.
- **#step 4:** Removed premature mention of `"folders"` in the callout (`"not just folders for UI tidiness"` → `"not cosmetic groups"`) since `Folders` is not introduced until Step 7; added missing `− Project: nimbus-all retired` in `changes`.
- **#step 5:** Added `<span class="term">Project Name</span>` definition to `body` (previously only defined in `callout`) and improved first-sentence clarity.
- **#step 6:** Defined `<span class="term">policy drift</span>` directly inside its glossary sentence (`"happens as duplicated rules fall out of sync"`). Added `fromShift: -10` / `0` / `10` on `a1`/`a2`/`a3` so the `missed!` link separates cleanly from `a2`.
- **#step 7–8 (node identity continuity bug):** Step 6 used `p5` for `billing-dev` and `p6` for `analytics-dev`, whereas Steps 7–8 accidentally reused `p5` for `analytics-dev`. Restored `p6` for `analytics-dev` in Steps 7–8 so node identity persists smoothly across Steps 6 → 7 → 8, and added `− analytics-prod and billing-dev collapsed into folder summary` to Step 7 `changes`.
- **#step 7–8 (Glossary definitions):** Updated `<span class="term">Folders</span>` and `<span class="term">Organization</span>` sentences so each is self-contained when read in the Glossary.
- **#step 9 (`changes`):** Added missing `+ Inheritance & boundaries panel` and `− Org, Folder grid & Platform admin hidden`, sized to fit without clipping on desktop.
- **`checks.ignore` rationale:** Ignored `changes-match-diff@step 5`, `changes-match-diff@step 6`, and `changes-match-diff@step 9` where multi-node view transitions (hiding Dev/Analytics in Step 5, switching to the 6-card sprawl grid in Step 6, switching to the linear inheritance diagram in Step 9) are summarized cleanly in `changes` instead of listing every individual node label.

## 3. Quiz Changes

- **Q1 (`why`):** Tightened `"Exhausting quota in dev hits everything inside the same project."` → `"Exhausting an API quota in dev throttles production calls to that API in the same project."` (accurate to GCP's per-API, per-project quota model).

## 4. Verification Commands & Outputs

- `npm run validate -- gcp/why-gcp gcp/resource-hierarchy`: `2 lessons checked, 20 steps · 0 errors · 0 warnings`
- `npm run facts -- gcp`: `97 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`
- `npm run content -- gcp/resource-hierarchy --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- Visual check: inspected `shots/gcp--resource-hierarchy--1..10.png` (and post-edit `4,6,7,8,9.png`) plus `390x844` mobile shot `gcp--resource-hierarchy--8.png`; no overlaps or clipped text.

## 5. Open Doubts

- None.

## Second pass (2026-12-03)

Independent second-pass verification against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, `notes/gcp/plan.md`, sibling review notes (`why-gcp.md`, `regions-zones.md`, `apis-gcloud-billing.md`, `iam-basics.md`, `org-policies-kms.md`, `design-landing-zone.md`), local `gcloud 499.0.0` CLI help (`gcloud projects --help`, `gcloud projects create --help`, `gcloud projects update --help`, `gcloud resource-manager --help`, `gcloud resource-manager folders --help`, `gcloud resource-manager folders create --help`, `gcloud organizations --help`, `gcloud beta projects move --help`), and Google Cloud (2026) primary documentation.

### Prior Fixes Held & Continuity Verified

- Confirmed all first-pass fixes remain intact: Step 2 `saves and deployments`, Steps 6–8 project/copy math (`3 × 3 = 9` total; `copied 8×`; `2 + 1 = 3` prod and `2 + 4 = 6` non-prod), Step 7–8 node ID continuity (`p6` for `analytics-dev`), Step 8 Folders-require-root framing, Step 9 IAM vs Org Policy/Deny inheritance, glossary definitions, and Q1 `why` per-API quota wording.
- Verified `<span class="term">` uniqueness across all 35 GCP lessons (`project`, `blast radius`, `Project Name`, `Project ID`, `Project Number`, `policy drift`, `Folders`, `Organization`, `Policy inheritance` appear only here), `why-gcp` → `resource-hierarchy` → `regions-zones` `next` pointers, and `nimbus-prod`/`Production`/`Prod Invoices` continuity into `iam-basics`, `org-policies-kms`, and `design-landing-zone`.

### Additional Fixes Made

- **#step 3 (`oops` link semantics, link routing & `changes`):**
  - Before: `oops` (`dev → prodBucket`, `rm bucket`) used `style: 'fail'` (drawing a dashed `✕` barrier as if deletion were blocked), shared `dev`'s right-side exit with `d1` (hiding part of `d1`), entered `toSide: 'b'` directly through the `deleted!` pill, and `changes` marked `Prod Invoices` with `−` despite the node remaining on canvas (`state: 'down'`).
  - After: Changed `oops` to `{ tone: 'red', label: 'rm bucket', fromSide: 'r', toSide: 'b', fromShift: -10, toShift: -52 }` alongside `fromShift: 10` on `d1`, and updated `changes` prefix to `~ Prod Invoices deleted by dev cleanup script`.
- **#step 1, #step 2 & #step 8 (link label vs packet overlap):**
  - Set `labelAt: 0.2` on `d1` in Steps 1–2 so `test traffic` and `flood` sit above the horizontal leg rather than on the vertical stem crossed by packets; aligned Step 8 `admin` (`y: 240`) with `org` (`y: 240`) so `org policy` sits cleanly above a straight horizontal arrow.
- **#step 4 & #step 5 (desktop `1440×900` sidebar clipping & `prodBucket` sublabel):**
  - Before: Step 4 clipped `WHAT CHANGED` lines 3–5, Step 5 clipped `− Dev and Analytics views hidden`, and Step 5 `prodBucket` carried `sub: 'global bucket host'`.
  - After: Tightened Step 4 `body` paragraph 2 / `callout` / `changes` and Step 5 `callout`, and changed Step 5 `prodBucket` `sub` to `'prod bucket'` (consistent with Steps 1 and 4), so all `WHAT CHANGED` items render unclipped at `1440×900`.
- **#step 8 & Quiz Q4 (2026 standalone Organizations & option balance):**
  - Updated Step 8 `"tied to your Google Workspace or Cloud Identity domain"` → `"typically tied to a Google Workspace or Cloud Identity domain"` (accounting for Google Cloud's 2025/2026 standalone organizations alongside domain-backed ones).
  - Updated Q4 option 0 from `'The project belongs to no Organization, so corporate admins cannot govern it'` (`76` chars, echoed stem `"Organization"`) to `'It stays owned by that personal account, outside corporate policies'` (`67` chars, balancing `[67, 67, 65]`) and aligned Q4 `why`.
- **`checks.ignore` kept:** `changes-match-diff@step 5`, `changes-match-diff@step 6`, and `changes-match-diff@step 9` remain justified because multi-node scene transitions (14 individual node adds/removes when zooming or switching layouts) are summarized cleanly in `changes`.

### Verification Output

- `npm run validate -- gcp/resource-hierarchy`: `✓ gcp/resource-hierarchy (10 steps)` · `0 errors · 0 warnings`
- `npm run content -- gcp/resource-hierarchy --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `npm run facts -- gcp`: `506 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`
- `node -e` arithmetic & text check: `3*3: 9`, `prod: 3`, `non-prod: 6`, `total: 9`, `copied: 8`; summary `101` chars; body `36–66` words/step; max sentence `22` words; `0` em dashes; quiz option lengths `[54, 58, 62]`, `[51, 54, 56]`, `[58, 61, 56]`, `[67, 67, 65]` (answers `[1, 0, 2, 0]`).
- Visual check: inspected all 10 desktop (`1440×900`) PNGs before phone (`4,9 --size 390x844`) in `/tmp/shots-resource-hierarchy` (deleted afterward); zero clipped `WHAT CHANGED` items, zero tag collisions, zero script errors.

### Open Doubts & Outside-File Items

- None.
