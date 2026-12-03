# Review Notes: `gcp/design-landing-zone`

Independent review pass (2026-12-03) against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, earlier review notes (`hybrid-networking.md`, `cicd-deploy.md`, `finops-quotas.md`, `org-policies-kms.md`, `service-accounts.md`, `vpc-subnets.md`, `firewalls-nat.md`), local `gcloud 499.0.0` help (`gcloud org-policies --help`, `gcloud resource-manager org-policies --help`, `gcloud compute shared-vpc --help`, `gcloud compute shared-vpc associated-projects add --help`, `gcloud logging sinks create --help`, `gcloud iam workload-identity-pools --help`), and Google Cloud (2026) primary documentation (`cloud.google.com`). Only `content/gcp/lessons/design-landing-zone.js` and this file were edited.

## 1. Factual Checks & Fixes (`#step: before → after (evidence)`)

- **#1 & #2 (`Teams isolated` metric & `Drift items` / diagram consistency):**
  - Before: Step 1 showed `Teams isolated: 1` while its panel explicitly stated `! zero isolation : dev tests share prod quotas and IAM scope`; Step 2 still showed `Teams isolated: 1` despite splitting into three standalone projects, drew a red `drifted rules` link from `Store Project` to `Analytics Project` (no such network link exists, matching `hybrid-networking.md`), and collided `Store Project`'s `CIDR clash!` tag with the vertical `style: 'fail'` `✕` marker.
  - After: Changed Step 1 `teams` metric to `0` (shared `nimbus-all`, zero isolation) and Step 2 to `'3 (ad-hoc)'` (`tone: 'warn'`), removed the bogus `Store → Analytics` link, kept `Analytics Project` `violet` per `notes/gcp/plan.md` with its red `6 drift items!` tag, and placed the `CIDR clash` label at `labelAt: 0.76` below `✕` on `sProj ↔ cProj` (`10.10.0.0/20` overlap).
- **#3 (Hierarchy layout, unexplained `nimbus-ops` & IAM drift math):**
  - Before: Step 3 included an unexplained `nimbus-ops` box connected from `Folder: Production` via a backwards `'govern'` link, left `Drift items 6 → 4` unexplained, and used ASCII `->` in the panel.
  - After: Focused Step 3 on `Organization` (`cloudresourcemanager.googleapis.com`) → `Folder: Production` (`store-prod`, `checkout-prod`, `analytics-prod`) and `Folder: Non-Prod` (`dev / staging sandboxes`), explained that switching personal IAM bindings to Google Groups clears the 2 IAM drift items (`6 → 4`), and replaced ASCII `->` with `→`.
- **#4 (`disableServiceAccountKeyCreation` semantics & 4 constraints panel):**
  - Before: Implied `constraints/iam.disableServiceAccountKeyCreation` reduced existing keys `4 → 1`, and merged two constraint names on one panel line (`constraints/compute.vmExternalIpAccess & gcp.resourceLocations`).
  - After: Clarified that `disableServiceAccountKeyCreation` blocks **new** static keys only while teams retire 3 existing app/laptop keys onto attached service accounts (leaving 1 external CI key), explained the remaining `2` drift items (per-project network/firewall drift fixed in Step 5), and listed all four full `constraints/...` names cleanly in the panel.
- **#5 (`roles/compute.xpnAdmin` scope, Shared VPC CIDRs & Network Connectivity Center — `hybrid-networking.md` flags):**
  - Before: Drew `roles/compute.xpnAdmin` on the `Host Project` zone sub and used `10.10.0.0/22` / `10.10.4.0/22` (colliding with `vpc-subnets`'s `10.10.0.0/22` and diverging from `hybrid-networking`'s `10.10.4.0/24` and `10.10.5.0/24`). Also sent `token` packets on `Checkout Subnet → Restricted VIP → Google APIs`.
  - After: Moved `roles/compute.xpnAdmin` scope explicitly to the **Organization or Folder** level in body and panel (`hostZ` sub changed to `nimbus-vpc · central NAT & rules`), aligned shared subnets to `store-subnet` (`10.10.4.0/24`) and `checkout-subnet` (`10.10.5.0/24`), verified `199.36.153.4/30` (`restricted.googleapis.com`), switched API calls to `http` packets, and added Network Connectivity Center (`networkconnectivity.googleapis.com`) in the callout for multi-VPC hub-and-spoke cases.
- **#6 (IAP SSH IP alignment & check order):**
  - Before: `Private Checkout VM` used `10.10.4.8` (inside `store-subnet`, not `checkout-subnet`).
  - After: Updated to `10.10.5.5 · 0 public IP` (matching `checkout-subnet` `10.10.5.0/24` and `hybrid-networking.js`), clarified IAM check (`roles/iap.tunnelResourceAccessor`) before the `35.235.240.0/20` TCP `:22` firewall rule, and added `gcloud compute ssh --tunnel-through-iap` in the callout.
- **#7 (Workload Identity Federation flow & Cloud Build SA alignment — `cicd-deploy.md` / `service-accounts.md`):**
  - Before: Drew `Git CI → STS + Creds --build--> Build + Reg → Cloud Deploy`, making `STS + Creds` appear to execute builds directly, and used ASCII `->` in box sub and panel.
  - After: Aligned with `service-accounts.md` and `cicd-deploy.md`: `Git CI` exchanges OIDC tokens with `STS + IAM Creds` (`bounce: true`, `OIDC ↔ 1h`) and triggers `Cloud Build + Reg` (`checkout-build`, `roles/logging.logWriter`, `roles/artifactregistry.writer`) → `Cloud Deploy` (`canary → prod`, `@sha256`).
- **#8 (Separated Log Router aggregated sink from Cloud Billing Export):**
  - Before: Merged Logging and Billing into one `Log Router + Billing` node feeding both BigQuery and GCS Audit Archive, and implied `roles/billing.viewer` reads BigQuery export tables.
  - After: Separated `Organization` → `Aggregated Sink` (`--include-children`, `logging.googleapis.com`) → retention-locked `GCS Audit Archive` + `BigQuery` inside `Project: nimbus-ops`, with `Billing Account` (`cloudbilling.googleapis.com`) → `BigQuery` (`Billing Export`, `env`/`team` labels) alongside `roles/billing.viewer` for Billing spend views.
- **#9–#10 (Blueprint topology, em-dash removal & Recap fit):**
  - Before: Step 9 wired `Org + Policies` only to `Keyless CI/CD` and `Shared VPC + IAP` only to `Team Folders` using `metric` packets on `subnets`; Step 10 Recap was 112 words (clipping bullets 4–5 and the `next` callout) and used an em dash (`—`).
  - After: Rebuilt Steps 9–10 as a clean 3→1→1 architecture (`Org + Policies`, `Shared VPC + IAP`, `Keyless CI/CD` → `Team Folders` (`Prod vs Sandbox override`) → `Ops Governance`), trimmed Recap to 70 words so all 5 bullets fit cleanly above `Back` / `Next` at `1440×900`, and rewrote the `next` callout without em dashes (`When Not to Over-Engineer on GCP`).

## 2. Glossary `<span class="term">`, Learnability & `changes` Edits

- **Removed duplicate `<span class="term">` tags** for terms already defined in earlier GCP lessons (`Organization`, `Folders`, `Organization Policy`, `Host Project`, `Shared VPC`, `Service Projects`, `Identity-Aware Proxy`, `Workload Identity Federation`, `Admin Activity`, `Billing Export` flagged by `finops-quotas.md`).
- **Self-contained new definitions:** Rewrote Step 1 `<span class="term">landing zone</span>` so the Glossary sentence defines it directly, and introduced `<span class="term">aggregated sink</span>` in Step 8 (`Organization-level Cloud Logging sink with --include-children`).
- **Legend & sidebar polish:** Consolidated redundant red legend items (`denied` + `fail`) into a 5-item single-row legend (`token`, `http`, `ack`, `metric`, `fail`), unified per-step panel IDs to `info`, and verified all `changes` lines match scene/metric diffs cleanly. Added Goal 6 covering Step 8 (`aggregated audit sinks and BigQuery Billing Export`).

## 3. Quiz Changes

- **Q1–Q5 (`answer` indices `[1, 2, 0, 2, 1]`):**
  - **Q1:** Replaced the `Merge back into one shared project` throwaway distractor with `Route team VPCs privately through Private Google Access restricted VIPs`.
  - **Q2 (`cicd-deploy.md` flag at line ~48):** Replaced `'Any service account created with Cloud Build builder permissions'` with `'Any workload running with roles/iam.serviceAccountTokenCreator'`, updated Option 0 to `roles/owner`, and fixed the right answer to `'Nobody unless an Org Policy Admin sets a scoped folder or project override'` (accurate for both folder- and project-scoped overrides via `roles/orgpolicy.policyAdmin`).
  - **Q3:** Replaced the joke `bashrc` and ephemeral-IP distractors with realistic CIDR mix-ups (`199.36.153.4/30` Restricted VIP and `10.10.5.0/24` Shared VPC subnet).
  - **Q4:** Replaced `allUsers` joke distractor with VM Metadata Server (`169.254.169.254`) confusion.
  - **Q5 (new):** Tests Step 8's org aggregated sink into a retention-locked `nimbus-ops` archive vs project-local 400-day retention.
  - Option lengths balanced (`69/62/71`, `65/62/74`, `65/67/65`, `69/73/75`, `68/72/68`).

## 4. Verification Output

- `npm run validate -- gcp/design-landing-zone`: `✓ gcp/design-landing-zone (10 steps) · 0 errors · 0 warnings`.
- `npm run content -- gcp/design-landing-zone --all`: `1 lesson · 0 likely mistakes (!) · 0 to review (·)` (no `checks.ignore`).
- `npm run facts -- gcp`: `506 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `node -e` checks:
  - CIDR non-overlap check across `10.10.0.0/22`, `10.10.4.0/24`, `10.10.5.0/24`, `10.20.0.0/24`, `10.30.0.0/16`: 0 overlaps.
  - Summary length `99` chars; step body words `28–46` (Recap `70`), max sentence `≤ 25` words on every step, `0` em dashes, `0` ASCII `->`.
- Visual inspection of desktop (`1440×900`, all 10 steps + re-shot Step 10) and phone (`390×844`, steps 5 & 8) in `/tmp/shots-design-landing-zone` (deleted afterwards): zero clipped labels, zero overlapping pills/packets, single-row legend, unclipped Recap bullets.

## 5. Open Doubts & Outside-File Items (Not Changed)

- **Open doubts:** None.
- **Outside-file items (not edited):**
  - `content/gcp/subject.js` line 178 (`iap-cidr` claim regex `IAP[^.\n]{0,40}(\\d+\\.\\d+\\.\\d+\\.\\d+/\\d+)`): greedy `{0,40}` strips the leading `3` from `35.235.240.0/20` if `IAP` appears closely before the CIDR (`IAP SSH (35.235.240.0/20)` matched `5.235.240.0/20`); making `{0,40}?` non-greedy fixes it.
  - `content/gcp/facts/gcp-reference.json`: does not currently list `roles/orgpolicy.policyAdmin` or `roles/compute.networkUser` (both verified via `cloud.google.com` docs; referenced in plain English where needed).
  - `notes/gcp/plan.md` line 92: lists `Keys = 0` as the third metric label, whereas `design-landing-zone.js` uses `Keys` (since the value starts at `3 → 4 → 1 → 0`).

## Sources

- `gcloud org-policies --help`, `gcloud resource-manager org-policies --help`
- `gcloud compute shared-vpc --help`, `gcloud compute shared-vpc associated-projects add --help`
- `gcloud logging sinks create --help`, `gcloud iam workload-identity-pools --help`
- `https://cloud.google.com/architecture/landing-zones`
- `https://cloud.google.com/vpc/docs/shared-vpc`
- `https://cloud.google.com/network-connectivity/docs/network-connectivity-center/concepts/vpc-spokes-overview`
- `https://cloud.google.com/iap/docs/using-tcp-forwarding`
- `https://cloud.google.com/build/docs/securing-builds/configure-user-specified-service-accounts`
- `https://cloud.google.com/iam/docs/workload-identity-federation`
- `https://cloud.google.com/logging/docs/export/aggregated_sinks`
- `https://cloud.google.com/storage/docs/bucket-lock`
- `https://cloud.google.com/billing/docs/how-to/export-data-bigquery`
- `https://cloud.google.com/resource-manager/docs/organization-policy/understanding-hierarchy`

## Second pass (2026-12-03)

Checked the landed lesson against later corrections in `service-accounts`, `org-policies-kms`, `cicd-deploy`, `hybrid-networking`, `security-vpc-sc`, and `finops-quotas`. Did not edit those lessons. `npm run validate` and `npm run content` both 0/0. `npm run facts -- gcp`: 500 mentions, 0 unknown names.

### Factual fixes (`#step: before → after (evidence)`)

- **#7 and Q4:** `sts.googleapis.com` was drawn and quizzed as if the exchange itself returned a 1-hour token (`1h OIDC`, `OIDC ↔ 1h`, why: “exchanges … at sts.googleapis.com for 1-hour tokens”). Now the GitHub OIDC JWT is only as long as that JWT, and `iamcredentials` mints the 1-hour access token. Build account is user-managed `checkout-build` with `roles/logging.logWriter` and `roles/artifactregistry.writer`, not the legacy Cloud Build builder role. Evidence: `service-accounts.js` quiz why; `cicd-deploy.js`; docs.cloud.google.com token types (Workload Identity Federation expiry matches the external token; service-account access token defaults to 1 hour) and AIP-4117.
- **#4:** “4 core guardrails” and compliant “EU/US” contradicted the five baseline rules and `constraints/gcp.resourceLocations = in:eu-locations`. Panel now lists all five, including `constraints/iam.allowedPolicyMemberDomains`. Callout: a JSON key does not expire on its own (no expiry unless an org policy sets one). Evidence: `org-policies-kms.js` steps 2–3, blocked count 5.
- **#5:** `roles/compute.xpnAdmin` is granted on the org or a folder, not on the host project. Shared subnets stay `store-subnet` `10.10.4.0/24` and `checkout-subnet` `10.10.5.0/24` (same pair as `hybrid-networking`, not a second `/22` pair).
- **#8 and Q5:** The sink does not always carry Data Access logs (off by default except BigQuery). Admin Activity already lasts 400 days in `_Required` and cannot be edited. The locked `nimbus-ops` copy matters because shutting down the team project deletes its logs. `roles/billing.viewer` is console spend, not the BigQuery export. Evidence: `security-vpc-sc` review; logging buckets docs (`_Required` retention fixed, project shutdown deletes project resources); `finops-quotas.js`.
- **#1:** “public IP + editor” is a personal editor grant on this older org, not the 2026 default Compute Engine service account. The first three JSON keys are on laptops; the 4th key (step 2) is the CI leak.

### Counts (`node -e`)

Keys `3, 4, 4, 1, 1, 1, 0, 0, 0, 0` (`3+1=4`, `4-3=1`, `1-1=0`). Drift `4, 6, 5, 2, 0…` (`4+2=6` firewalls and the CIDR clash, `6-1=5` personal IAM, `5-3=2` public IPs, ACLs, and regions, `2-2=0`). Teams isolated `0 → 3 (ad-hoc) → 3`. `10.10.4.0/24` and `10.10.5.0/24` do not overlap `10.10.0.0/22` or PSA `10.88.0.0/20`. They do sit inside the old ad-hoc `10.10.0.0/20`, which is gone before the host VPC is drawn. Steps 4–6 keep Keys at 1 on `warn` so the remaining CI key does not turn green.

### Learnability

Step 4 body was shortened so the no-expiry callout sits above the fold (the changes list still scrolls). Recap bullets shortened so all five are visible; IAP `35.235.240.0/20` stays in step 6 and Q3, and the Sandbox override stays in step 9. The next callout is after the quiz in the scrolling guide.

### Quiz

Q4 why only (STS vs `iamcredentials`, and why `169.254.169.254` is wrong for GitHub). Q5 why only (`_Required` is already immutable; the central lock survives project shutdown; sinks do not anonymize). Options and answer indexes unchanged (`1, 2, 0, 2, 1`).

### Open doubts

- Service project ids here are `store-prod` / `checkout-prod`. `hybrid-networking` uses `nimbus-store` / `nimbus-checkout` on the same host and the same two subnets. Left as the folder story.
- Subnet use is not `roles/compute.networkUser` (not in `gcp-reference.json`). The picture matches hybrid: each team uses one subnet. Not spelled as a subnet IAM grant.
- Orgs created on or after 3 May 2024 already force uniform bucket-level access on new buckets. This story is still the older org with open ACLs.

### Experiments

- `node -e` CIDR overlap and the key/drift ledger above.
- `gcloud` was not required; WIF lifetimes and Shared VPC Admin scope were checked on docs.cloud.google.com (2026-12-01) and the sibling lessons.
- Screenshots of steps 1, 3, 4, 5, 7, 8, 9, 10 at 1440×900 and step 4 at 390×844, read, then deleted from `/tmp`. Nothing written under `shots/`.
