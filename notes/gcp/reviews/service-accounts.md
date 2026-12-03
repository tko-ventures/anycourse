# Review Notes: `gcp/service-accounts`

Reviewer pass against `docs/REVIEW.md`, `docs/AUTHORING.md`, `docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`, local `gcloud 499.0.0`, and Google Cloud (2026) primary documentation.

## 1. Factual Checks & Fixes

- **#4 (JSON key expiry wording):**
  - Before: `"Service account JSON keys do not auto-expire cleanly in daily work."`
  - After: `"User-managed JSON keys never expire by default."` (user-managed service account keys have no default expiration unless restricted by an Org Policy such as `constraints/iam.serviceAccountKeyExpiryHours`).
- **#7 (Workload Identity Federation protocol flow):**
  - Before: Diagram drew `GitHub CI → STS API → IAM Credentials --deploy--> Cloud Run`, implying `IAM Credentials` directly deploys to Cloud Run.
  - After: Moved `STS API` (`sts.googleapis.com`) and `IAM Credentials` (`workloadIdentityUser`) to the token-exchange path below (`GitHub CI` ↔ `STS API` → `IAM Credentials`, `bounce: true`), while `GitHub CI` deploys directly to `Cloud Run` on the top row (`deploy (1 h)` with `kind: 'http'`, `back: 'ack'`).
- **#9–#10 (`Token Issuers` vs `STS + IAM Creds` label):**
  - Before: `GCP Workloads` linked via `Metadata` into a box titled `STS + IAM Creds`, conflating the local VM/Cloud Run Metadata Server (`169.254.169.254`) with external `sts.googleapis.com` and `iamcredentials.googleapis.com`.
  - After: Renamed `stsBox` to `Token Issuers` (`sub: 'Metadata, STS & IAM Creds'`) and separated `l1`/`l2` arrivals with `toShift: -12` and `toShift: 12`.
- **Verified against `gcloud 499.0.0`, `gcp-reference.json`, and primary docs:**
  - Verified `iamcredentials.googleapis.com`, `sts.googleapis.com`, `roles/iam.serviceAccountUser`, `roles/iam.serviceAccountTokenCreator`, `roles/iam.workloadIdentityUser`, `roles/cloudsql.client`, `169.254.169.254` with `Metadata-Flavor: Google`, `3600 s` (1 h) token TTL, and `gcloud config set auth/impersonate_service_account` (`gcloud config set --help`).
  - Verified `next` callout points to `Org Policies, Secrets & Cloud KMS`, matching Lesson 7 in `content/gcp/subject.js`.

## 2. Learnability, Diagrams & Continuity Edits

- **#1 & #5 (Glossary self-containment):**
  - Rewrote the `<span class="term">service account</span>` sentence (Step 1) and `<span class="term">Metadata Server</span>` sentence (Step 5) so each single-sentence Glossary entry is fully self-contained.
- **#2 & #4 (Misleading `style: 'fail'` barriers & node continuity):**
  - Changed `w1`, `s1`, `s2` (Step 2) and `d1`, `a1`, `a2` (Step 4) from `style: 'fail'` to `{ tone: 'red' }` so unauthorized access paths do not show `✕` block icons.
  - Kept `Orders DB` at `y = 140` in Step 4 (matching Steps 1–3 and 5–6) so it no longer jumps vertically into `Prod Invoices`’s position.
- **#5, #6, #8 (Visual spacing & protocol consistency):**
  - Adjusted `meta` (`y = 232`) and `m1` (`fromSide: 'b', toSide: 'l'`) in Step 5 so the `ADC` label has clear breathing room.
  - Aligned Step 6 (`Dev laptop` ↔ `IAM Credentials` below, `Dev laptop` → `Orders DB` above) with Step 5’s pattern.
  - Added `fromShift: -10` / `fromShift: 10` on `t1`/`t2` in Step 8 so `SQL token` and `GCS token` exit `GKE Metadata` cleanly without overlapping.
  - Activated `'http'` legend packets in Steps 1, 5, 6, 7 so every declared legend kind appears in the diagrams.
- **#9 (Forward-reference removal):**
  - Replaced Step 9’s forward pointer (`"Next lesson shows..."`) in the `warn` callout with a self-contained rule (`"Isolate any unavoidable legacy key in its own minimal project and rotate it on a strict schedule."`).
- **#2–#10 (`changes` & Recap length):**
  - Tightened `changes` across Steps 2–9 and trimmed Recap bullet 5 in Step 10 so all 5 bullets fit inside the 1440×900 desktop sidebar without clipping.

## 3. Quiz Changes

- **Q1 & Q2:** Balanced option lengths (`73/77/74` and `75/77/79` chars) so the right answer is no longer longest.
- **Q3:** Fixed longest-option giveaway (`13/26/36` → `51/50/51` chars) by pairing each IAM role with a concise description.
- **Q4:** Rebalanced lengths (`76/74/77` chars) and varied option order so answer indices across Q1–Q4 are `[1, 0, 2, 1]` instead of `[0, 1, 2, 2]`.

## 4. Verification Output

- `npm run validate -- gcp`: `7 lessons checked, 70 steps · 0 errors · 0 warnings`.
- `npm run facts -- gcp`: `170 mentions of known names · 0 names not in gcp/facts/gcp-reference.json`.
- `npm run content -- gcp/iam-basics gcp/service-accounts gcp/org-policies-kms --all`: `3 lessons · 0 likely mistakes (!) · 0 to review (·)`.
- `node -e` prose/quiz check: body 33–60 words/step, max sentence 24 words, max token 36 chars, zero em dashes, zero ASCII `->` in prose/changes, quiz option lengths `73/77/74`, `75/77/79`, `51/50/51`, `76/74/77`.
- Visual inspection of desktop `gcp--service-accounts--1..10.png` (post-edit `2,4,5,6,7,8,9,10`) and phone `390x844` (`3,7`): clean spacing, no overlapping links or clipped Recap bullets; all `shots/gcp*.png` deleted afterward.

## 5. Open Doubts

- None.

## Second pass (2026-12-03)

Rechecked the first-pass fixes against the current file: no `style: 'fail'` on the allowed-but-risky paths in steps 2 and 4; `Orders DB` stays at y 140 in step 4; glossary sentences for service account and Metadata Server are still one sentence each; step 7 still shows GitHub deploying to Cloud Run on the top row and the token exchange below; step 9 callout does not point at the next lesson; `gcloud config set auth/impersonate_service_account` is still the property in `gcloud 499.0.0` (`gcloud topic configurations`); next callout still names `Org Policies, Secrets & Cloud KMS`. `node -e '60*60'` is 3600. Key count on the leak step is still 1 (one key, plus a copy).

### Factual fixes

- #2: “historically carried `roles/editor`” → this project still holds `roles/editor`, and organizations created after May 3, 2024 do not get that grant automatically (`cloud.google.com/iam/docs/service-account-types`). The blast radius stays the scenario, not the 2026 default.
- #4: Credential chip `Token TTL: indefinite` → label `Credential TTL`, value `no expiry` on the key step only. Access tokens minted from a user-managed key still default to 3600 s (`cloud.google.com/docs/authentication/token-types`: default 1 hour; self-signed JWT max 1 hour). Keys themselves never expire unless an org policy sets an expiry (`cloud.google.com/iam/docs/keys-create-delete`, `cloud.google.com/iam/docs/service-account-creds`). Step 5 changes now say Credential TTL → 3600 s, not a jump up from “indefinite”.
- #6: “audit logs record both identities on every call” → “Most Cloud Audit Logs show both the human caller and the impersonated service account” (`cloud.google.com/iam/docs/service-account-impersonation`). `GenerateAccessToken` is a Data Access log and is off by default.
- #7: panel “sts.googleapis.com checks repo & branch claim” and callout “Pool condition” → the provider attribute condition, which you set (`assertion.repository_owner` and `assertion.ref`, `cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines`). STS does not check repo and branch unless that condition is configured.
- #7 quiz: “exchanges a GitHub JWT at sts.googleapis.com for a 1-hour token” → JWT goes to `sts.googleapis.com`, then `iamcredentials` mints the 1-hour token. Workload Identity Federation sets the federated token expiry to the external token’s expiry (`token-types`), not to 3600 s. `generateAccessToken` defaults to 1 hour.
- #8: “GKE … binds each Kubernetes ServiceAccount” → the metadata server intercepts; you bind with `roles/iam.workloadIdentityUser`. Pods call `169.254.169.254`, not `sts.googleapis.com` (`cloud.google.com/kubernetes-engine/docs/concepts/workload-identity`, updated 2026-12-02). The metadata server may call STS internally. Default access token from that server is still 3600 s.
- #9: “limit leaks to one hour” → “By default, short-lived tokens expire within one hour”. `generateAccessToken` can be up to 12 hours (43200 s) only when `constraints/iam.allowServiceAccountCredentialLifetimeExtension` lists that service account. That constraint name is not in `gcp-reference.json`, so the lesson does not name it.
- #10: “CI and GKE pods use Workload Identity Federation (`sts.googleapis.com`)” → GitHub CI calls `sts.googleapis.com`; GKE pods use the metadata server. Both keep zero keys.

### Learnability

- #8 panel `->` → `→`.
- #5 `changes` names the new token panel so the new panel id is not an unlisted add.
- Metric label is `Credential TTL` so the chip can show `no expiry` for the key without calling that a token TTL. Steps 1–3 and 5–10 stay `3600 s`.

### Quiz

- Q4 only. Answer index stays 1. Options are 81/81/81 characters. Why now separates the STS federated token (lifetime of the GitHub JWT) from the 1-hour `iamcredentials` access token. Q1–Q3 unchanged (73/77/74, 75/77/79, 51/50/51).

### Verification

- `npm run validate -- gcp/service-accounts`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/service-accounts --all`: 0 likely mistakes, 0 to review.
- `npm run facts -- gcp`: 503 mentions, 0 names not in `gcp/facts/gcp-reference.json`.
- Desktop shots of steps 2, 4, 7, 8, 10 at 1440×900 and a 390×844 shot of step 8. Desktop: no overlap, no `✕` on the editor or stolen-key paths, recap bullets fully visible, step 4 chip `no expiry` beside the key tag `never expires!` and the 3600 s sentence. Phone: metric row scrolls; the 800 px GKE scene shows pods first and the rest by scrolling. Not a layout rewrite. PNGs deleted from `/tmp`; nothing written under `shots/`.

### Open doubts

- Step 7 still draws GitHub → STS → IAM Credentials as one bounce. The runner calls both APIs; STS does not call `iamcredentials.googleapis.com`. The panel states the two hops. Relaying the links would cross the STS box, so the exchange-order drawing stays.
- Metadata responses often show `expires_in` 3599, and the server may return a cached token with less than 3600 s left (it caches until about 5 minutes remain). The documented lifetime is still 1 hour.
- GKE’s 2026 recommended path grants roles directly to the Kubernetes principal (`principal://…/ns/…/sa/…`). Impersonation through `roles/iam.workloadIdentityUser` is still supported and is what this lesson teaches. Direct grants are not drawn.
- “Number-one credential leak” is an unsourced superlative in the step 4 callout. Left as-is; docs do not rank leak types.
- GitHub’s OIDC examples have `exp - iat` of 300 s, but the GitHub prose does not state a 5-minute lifetime, so the lesson does not either.

### Outside-file continuity notes

- `content/gcp/lessons/design-landing-zone.js` quiz why says Workload Identity Federation exchanges GitHub OIDC tokens at `sts.googleapis.com` for 1-hour tokens. That skips the same split fixed here: the STS token tracks the GitHub JWT, and the 1-hour default is the later `iamcredentials` token. Not edited.
- `content/gcp/lessons/gke-architecture.js` also teaches only the `roles/iam.workloadIdentityUser` impersonation path for GKE, which remains valid but is no longer the only or the recommended 2026 setup. Not edited.
- The Google APIs Service Agent (`PROJECT_NUMBER@cloudservices.gserviceaccount.com`) can still receive `roles/editor` on projects created before April 2026. That is a different identity from the Compute Engine default service account in step 2. Not edited.
