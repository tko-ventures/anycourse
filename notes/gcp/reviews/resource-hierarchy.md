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
