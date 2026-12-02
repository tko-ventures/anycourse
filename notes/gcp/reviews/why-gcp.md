# Review: `gcp/why-gcp` (Why Google Cloud Exists)

## 1. Factual & Arithmetic Fixes

- **#step 1–4, 9 (utilization & idle capacity math):**
  - Before: Step 1 stated `4` servers at `~30%` load (`1.2` server units, `70%` idle), Step 2 pushed traffic `5×` (`6.0` units), yet Step 3 claimed `12` servers ran at `85%` utilization (`10.2` units ≠ `6.0`) and listed `Idle 70 → 15%` in `changes` (previous step was `0%`, not `70%`). Step 4 claimed `3` servers at `load: 0.45` (`55%` idle) while the `Idle capacity` metric showed `10%`, and Step 9 showed `3` servers at `load: 0.42` + `4` idle dev VMs (`~82%` idle) while the metric showed `60%`.
  - After (`node -e` verified):
    - Step 1: `4` servers at `30%` (`load: 0.3`, `1.2` units) → `70%` idle.
    - Step 2: `8×` traffic spike (`9.6` units on `4` servers = `240%` demand) → `100%` load, `0%` idle, `420` dropped.
    - Step 3: `+8` servers (`4 → 12`), `9.6 / 12 = 80%` utilization (`load: 0.8`), `Idle 0 → 20%`.
    - Step 4: Scale down to `2` right-sized servers (`1.2 / 2 = 60%` load, `load: 0.6`) → `Idle 20 → 40%`. Updated `terminates` wording ("the moment those instances terminate" rather than "shut down", since stopped Compute Engine VMs still bill attached Persistent Disks).
    - Steps 5–8, 10: Baseline updated consistently to `2` servers, `40%` idle, `load: 0.6`.
    - Step 9: `+4` forgotten idle dev VMs (`2 + 4 = 6` active servers; `1.2 / 6 = 20%` active) → `80%` idle.
- **#step 5 (narrative continuity with Step 1 callout):**
  - Before: `"Nimbus Shop starts selling in North America."` contradicted Step 1's callout (`"while US shoppers still cross the public internet to reach Europe"`) and `US shopper RTT: 150 ms` already shown on Steps 1–4.
  - After: `"US traffic grows, and North American shoppers still cross a dozen unrelated carrier networks before reaching Belgium."`

## 2. Learnability & Diagram Edits

- **#step 6 (PoP glossary & jargon removal):** Moved the functional definition into the `<span class="term">Points of Presence</span>` sentence (`"where user traffic enters its private subsea and terrestrial fiber"`) and replaced the unexplained tag `cold-potato fiber` on `Google PoP` with `private backbone`.
- **#step 7:** Clarified `"Running Checkout on VMs also meant patching Linux..."` to bridge VM elasticity (Step 3) to Cloud Run (Step 7).
- **#step 8:** Rewrote the `<span class="term">shared responsibility</span>` sentence so the built-in Glossary shows both Google's side and the customer's side in one self-contained sentence.
- **#step 9:** Rewrote the `<span class="term">FinOps</span>` sentence to actually define the term (`"cloud financial operations that pair cost visibility with quotas and billing alerts from day one"`).
- **#step 9–10 (`changes`):** Added missing transitions (`− Security split hidden`, `+ Deployment view, 4 idle dev VMs & bill panel` in Step 9; `− Unexpected weekend bill closed`, `+ US shoppers, Google PoP and Cloud balance restored` in Step 10) and shortened Step 9 bullets so none clip inside the desktop sidebar.
- **`checks.ignore` rationale:** Ignored `changes-match-diff@step 8`, `continuity@step 8`, and `changes-match-diff@step 9` because Step 8 deliberately switches from the deployment architecture view to the two-zone Shared Responsibility comparison and Step 9 switches back; enumerating all 8 swapped nodes individually in `changes` would clutter the learner UI.

## 3. Quiz Changes

- **Q2:** Replaced silly/extreme distractors (`"moves the Orders database into the shopper’s browser"`, `"disables TLS encryption"`) with plausible misconceptions (`"caches live checkout database writes locally at the edge"`, `"forwards requests through local ISP peering until Belgium"`), balanced to 59–60 chars.
- **Q3:** Changed `"attaches a public IP with no firewall rules"` to `"adds <code>0.0.0.0/0</code> to its authorized networks"` (accurate to Cloud SQL, which denies direct unproxied IPs by default unless an authorized network CIDR is added) and tightened distractors (`"block public traffic automatically"` / `"approves every database network rule"`).
- **Q4:** Replaced `"doubles prices automatically"` with `"charges extra penalty fees whenever auto-scaling runs"`.

## 4. Verification Commands & Outputs

- `npm run validate -- gcp/why-gcp gcp/resource-hierarchy`: `2 lessons checked, 20 steps · 0 errors · 0 warnings`
- `npm run facts -- gcp`: `97 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`
- `npm run content -- gcp/why-gcp --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`
- `node -e` arithmetic & text check: `step1_idle: 70`, `step2_demand_pct: 240`, `step3_load_pct: 80`, `step3_idle_pct: 20`, `step4_load_pct: 60`, `step4_idle_pct: 40`, `step9_load_pct: 20`, `step9_idle_pct: 80`; all steps ≤ 78 words body, all sentences ≤ 22 words.
- Visual check: inspected `shots/gcp--why-gcp--1,2,3,4,6,8,9,10.png` and `390x844` mobile shot `gcp--why-gcp--6.png`; no overlaps or clipped labels.

## 5. Open Doubts

- None. Note that latency (150 ms / 45 ms), drop count (420), and server counts are illustrative scenario values (explicitly framed as illustrative in Step 1).
