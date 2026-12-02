# Review Notes: `gcp/regions-zones`

Reviewer pass against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, and Google Cloud (2026) primary documentation.

## 1. Factual Checks & Fixes

- **#metric (`scope` label) & #6–#7:** `Failure domain` had values `continent` (Step 6) and `residency` (Step 7). `europe-west1` (Belgium) + `us-central1` (Iowa) spans two continents (Europe and North America), not one, and data residency is a legal boundary rather than a failure domain. Renamed metric label to `Active scope` and set Step 6 → `multi-region`, Step 7 → `EU + US split` (evidence: Google Cloud regions/zones geography and Cloud Storage/VPC placement docs).
- **#5 (`Global ALB` premature switch):** Step 5 showed `Global ALB (Anycast IP)` before multi-region or global load balancing was introduced, while Step 6's `changes` already claimed `~ Global ALB steers shoppers to nearest region`. Kept `lb` as `Regional LB` (`europe-west1`) in Step 5 and upgraded to `Global ALB` (`Anycast IP`) in Step 6.
- **#7 (Atlantic fiber latency wording):** `"Signals across the Atlantic take roughly 90 ms just at the speed of light in fiber"` → `"A round trip between Iowa and Belgium takes roughly 90 ms at the speed of light in fiber."` One-way transatlantic propagation in fiber (~6,000–7,000 km at ~200,000 km/s) is ~30–35 ms; ~90 ms is the round trip between US Central (Iowa) and Belgium (`europe-west1`).
- **#9 (Load balancer naming):** Updated prose from generic `"Global External Load Balancer"` to Google Cloud's current name `"global external Application Load Balancer"`, matching `Global ALB` in the diagram.
- **Verified against GCP docs / `gcp-reference.json`:**
  - `europe-west1` holds zones `europe-west1-b`, `europe-west1-c`, `europe-west1-d`; `us-central1` holds `a`, `b`, `c`, `f`.
  - Inter-zone RTT within a region is sub-millisecond (`< 1 ms`, safely covered by `< 2 ms`), while inter-zone traffic in the same VPC region is billed (`$0.01/GiB`).
  - Cloud Storage `EU` multi-region stores objects strictly within EU member states (excluding UK/Switzerland).
  - Cloud DNS managed zones / VPC networks / IAM are global across regions without VPC peering.

## 2. Learnability, Diagrams & Continuity Edits

- **#2, #3, #4, #5, #6, #7, #8, #9 (`changes` accuracy):**
  - #2: Changed `− Zone europe-west1-b loses power` to `~` (zone node stays on canvas in `down` state) and listed `Shopper RTT 25 → —`.
  - #3: Added `+ Regional LB` and `Active scope zone → region` to `changes`.
  - #4: Added `sqlCB` (`Checkout C → Orders DB`, dashed amber cross-zone hop) and corresponding flow so `Checkout C` is not a dead-end and both cross-zone hops appear; listed `− Inner zone b and c frames simplified to zone labels`.
  - #5: Added `sqlCB` flow for US traffic through `Checkout C → Orders DB`.
  - #6: Reused `reg` node ID for `Region: europe-west1` so the zone slides cleanly upward instead of vanishing and reappearing; moved `reg` (`y = 125`) and `usReg` (`y = 370`) apart so `async repl` sits in the 97 px gap rather than crossing `usReg`'s top border; listed merged boxes in `changes`.
  - #7: Removed the hanging `EU residency` tag pill on `euDb` (the `blocked` link exited directly through the pill) and placed `sub: 'EU residency'` inside `EU Data`; used `y = 125` / `y = 370` so `90 ms · EU law` sits cleanly in open space instead of overlapping `usReg`'s border.
  - #8: Rewrote Step 8 sentences so `<span class="term">multi-regional</span>` and `<span class="term">global service</span>` are genuinely defined in their glossary sentences (all sentences ≤ 20 words).
  - #9 & #10: Defined `<span class="term">Anycast IP</span>` inline in Step 9 (splitting sentence to ≤ 19 words); adjusted `Global VPC network` (`y = 250, h = 376`) and nested subnets (`y = 166`, `y = 342`) so `Subnet: europe-west1` no longer crowds `vpc`'s 26 px header strip. Polished Step 10 takeaway #3 (`ocean RTT` → `cross-ocean latency`).
- **`checks.ignore` justification:** Added `checks: { ignore: ['changes-match-diff@step 8', 'continuity@step 8', 'changes-match-diff@step 9'] }`. Step 8 (`insight`, also referenced by `subject.js` `banner: { lesson: 'regions-zones', step: 8 }`) intentionally swaps the live Nimbus Shop topology for a 4-column GCP resource-scope table before Step 9 restores the deployment inside the Global VPC; enumerating every inner box in `changes` would add clutter without aiding comprehension.

## 3. Quiz Changes

- **Q3:** Replaced `'A regional Cloud SQL primary database'` and `'A zonal Persistent Disk attached to a VM'` (the adjectives `regional` and `zonal` gave away `'global'` by elimination) with 4 unhinted GCP resources (`Cloud SQL primary database instance`, `Persistent Disk attached to a Compute VM`, `Cloud Run service handling HTTP requests`, `VPC network spanning multiple regions`), `answer: 3`.
- **Q4:** Replaced weak distractors (`cannot encrypt`, `reject objects over 10 MB`) with realistic misconceptions of matched length (59 / 64 / 66 chars), `answer: 2`.
- Answer distribution across the 4 questions is now `0, 1, 3, 2` (all distinct indices).

## 4. Verification Output

- `npm run validate -- gcp/regions-zones gcp/apis-gcloud-billing`: `✓ gcp/regions-zones (10 steps)` — `0 errors · 0 warnings`.
- `npm run facts -- gcp`: `97 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `npm run content -- gcp/regions-zones --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)`.
- `node -e` prose/quiz check: body 32–74 words/step, max sentence 25 words, quiz option lengths `45/48/48`, `46/52/44`, `37/42/42/39`, `59/64/66`.
- Visual inspection of `gcp--regions-zones--{1..10}.png` (post-edit `4..10`) and mobile `390x844` (`step 9`): no overlapping labels, links, or cramped zones.

## 5. Open Doubts

- None.
