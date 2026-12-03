# Review notes: `gcp/cloud-storage`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json`,
local `gcloud 499.0.0` help text (read-only), the Cloud Storage documentation fetched on
the review date (`docs.cloud.google.com/storage/docs/...`; `cloud.google.com/storage/docs/...`
redirects there) and anonymous read-only `curl` probes of `storage.googleapis.com`
(section 5). Quoted doc phrases are as the fetch tool returned them; I did not compare
them with the pages character by character.

## 1. Factual errors fixed

- **#3 dual-region "optional Turbo RPO 0" (box and panel) → removed.** Turbo replication
  is not RPO 0: "For buckets using turbo replication, the RPO for objects is 15 minutes"
  (docs `availability-durability`; default replication targets 99.9% within one hour,
  100% within 12 hours). The box now says what `eur4` is, `Finland + Netherlands`
  (docs `locations`: `EUROPE-NORTH1` and `EUROPE-WEST4`). RPO is also not defined until
  lesson 31.
- **#3 callout "Bucket location cannot be changed in place later; moving regions requires
  creating a new bucket"** → a location is not editable, but it can be changed by a bucket
  relocation (which can block writes) or by copying into a new bucket. Docs `locations`:
  "You can relocate a bucket after it's created"; `bucket-relocation/overview`: needs
  Storage Intelligence, some moves have write downtime. (gcloud 499 help still says "cannot
  be changed after creation"; it predates relocation.)
- **#3 "Regional keeps data in one metro"** → "a region". **"multi-region spans a
  continent"** → "a large area such as the EU" (docs `locations`; the EU multi-region is EU
  member states, not the continent). **"multi-zone durability"** → "at least two zones"
  (docs: "store data redundantly in at least two availability zones").
- **#1–#3 metric Placement, and #2 `name clash!`.** A name clash is not a placement, and
  with it removed the metric never changed (`npm run content` flags that as a likely
  mistake). The metric now tells a true story: the bucket was created without a location,
  so steps 1–2 read `US (default)` and step 3 moves it to `europe-west1`.
  `gcloud storage buckets create --help`: "If not specified, the location used by Cloud
  Storage is us."
- **#1–#3 metric Access guard `IAM default` → `IAM + ACLs`.** That is the default the
  step-4 leak needs: `--[no-]uniform-bucket-level-access` "Default is False" (same help).
- **#4 "Older buckets allow fine-grained object ACLs"** → "Unless you switch them off".
  Any bucket created through gcloud or the API without the flag has ACLs on.
- **#4 "Object ACL : overrides intent"** → ACLs do not override IAM; access is granted if
  either allows it. Body, callout and panel now say so.
- **#4 metric Cost shape `egress spike!`** → `regional base`. Nothing in the step is about
  egress cost.
- **#4 leak drawn with `denied` packets on a path that succeeds.** Now an `http` request
  that comes back as an `object` over the same red links.
- **#5 `roles/storage.objectAdmin` "only for lifecycle admins"** → "only to jobs that must
  overwrite or delete". objectAdmin has no `storage.buckets.update`, so it cannot set a
  lifecycle configuration (docs `access-control/iam-roles`; that needs `roles/storage.admin`).
- **#5 tag `ACLs stripped` → `ACLs ignored`.** UBLA disables ACLs, it does not delete them:
  "Objects regain their saved ACLs" if it is switched off, which is possible for 90 days
  (docs `uniform-bucket-level-access`). The panel now carries the 90-day lock.
- **#5 "Lock the rule org-wide"** → "require it on every new bucket". The constraint is not
  retroactive: "Pre-existing buckets with uniform bucket-level access disabled are not
  required to enable it" (docs `org-policy-constraints`).
- **#6 delete link drawn with `denied` packets.** The delete succeeds (the tempting quiz
  answer is that Archive refuses it). Now an `http` call with an `ack`; the restore is an
  `object` coming back. Red stays: a budget breach is red in `notes/gcp/plan.md`.
- **#6 callout "far costlier than Standard"** → "can cost more than Standard". No price is
  given in the lesson and I could not read the Belgium row of the pricing page (section 6).
- **#7 "differing strictly in storage price, minimum duration, and retrieval fees"** →
  "strictly" dropped; availability also differs (docs `storage-classes` table).
- **#7 metric Min days `30`, #8 `0`.** 30 belonged to nothing in step 7 (the diagram shows
  all four classes and sends the snapshots to Standard). Now `365 → 0` in #7, with the
  sentence "The 7-day snapshots belong in Standard", and `met by age` in #8.
- **#8 "Lifecycle rules run asynchronously within roughly 24 hours"** → no time is promised
  for an action ("there can be a lag"); 24 hours is how long a *changed configuration* can
  take to apply (docs `lifecycle`).
- **#8 panel "pair Object Versioning + NoncurrentAge delete rules".** `NoncurrentAge` is
  not a condition name (the real ones are `daysSinceNoncurrentTime`, `numNewerVersions`,
  ...), and Object Versioning is not taught. Replaced by two true lines: time already stored
  counts toward the new class's minimum (docs `lifecycle`), and Autoclass stops at Nearline
  unless its terminal class is set to Archive (docs `autoclass`).
- **#8 Autoclass had no cost.** Callout now says it adds a management fee (docs `autoclass`:
  "A management fee and enablement charge apply").
- **#8 text vs diagram.** The text stopped at Coldline while the diagram went on to Archive
  at 365 days. The text and panel now include Archive at 365.
- **#9–#10 "expired or altered signature → 403 SignatureDoesNotMatch", link `403 expired`.**
  Only an altered URL gives `403 SignatureDoesNotMatch` (observed, section 5). An expired
  one is `400 ExpiredToken` (docs `xml-api/reference-status`). Panel and link fixed; the red
  box is now `Expired URL`.
- **#9 panel: direct browser upload needs CORS.** Added one line. A cross-origin `PUT` to
  the XML API is only allowed "based on the configuration on the bucket" (docs
  `cross-origin`), so the design as drawn would fail in a browser without it.
- **#9 callout** now gives the V4 limit, 7 days (docs `signed-urls`: "604800 seconds";
  observed in section 5).
- **#10 "dual-region / multi-region for wider durability"** → "to outlive a region".
  Durability is the same 11 nines everywhere (docs `availability-durability`).
- **#2 rename drawn in red with `denied` packets** → amber with `object copy` packets. The
  rename works; it is slow and billed per operation. The callout now names the real way out,
  hierarchical namespace: folders rename "atomically", and it "can't be changed after the
  bucket is created" (docs `hns-overview`).

Checked and left as they were: bucket names in one global namespace, 409 on a taken name
(docs `buckets`, `reference-status`: `BucketNameUnavailable` 409); objects immutable; flat
namespace and console folders; `europe-west1` in Belgium; minimums 0 / 30 / 90 / 365 and
the access guidance per class; millisecond access for every class; 365 − 7 = 358; Autoclass
128 KiB and no retrieval or early-deletion fees; objectCreator "Does not give permission to
view, delete, or overwrite objects"; anonymous read of a private bucket → 403 (section 5);
keyless signing through the IAM Credentials API; the `next` callout names lesson 17 as in
`subject.js`.

## 2. Learnability edits

- Terms now defined where they first appear: `object` (#1), `prefix` (#2), `hierarchical
  namespace` (#2), `bucket location` (#3, was "bucket placement"; the docs and the gcloud
  flag say location), `storage class` (#6; it was in the lesson title and never defined),
  `UBLA` spelled out in #5 before the metric and zone use it. ACL expanded in #4.
- #2 had two red failures; only the 409 is one now.
- The gate node is `Access check` in #4 (`IAM or ACL allows`) and #5 (`IAM only`) instead
  of `Bucket Policy` (an S3 term) turning into `Uniform IAM`.
- `nimbus-db-snapshots` → `nimbus-prod-db-snapshots`, to follow the naming tip in #1.
- #1 link label `PUT 2026/01/inv.pdf` → `PUT inv-1042.pdf` (the key in the text).
- Bodies shortened (54–72 words) so that the callout is not clipped (#8 was) and the first
  "What changed" line shows at 1440×900 where it can. `changes` lines rewritten to name the
  nodes that came and went; ASCII `->`, `>=`, `<=` replaced.
- `Min days` lost its unit so that `met by age` can be a value.
- Legend: `denied` removed (it looked the same as `fail`: both red squares), `repl` added as
  "object copy", `record` is "object".
- Steps 9 and 10 share one `signedUrlScene()` helper instead of two copies of the scene.
- Recap rewritten to match; the quiz header still shows at 1440×900.

## 3. Quiz changes

Answer positions 1, 2, 0, 1, 2.

- Q1 asked "why did it fail" with two strawmen (reserved short words, a VPC subnet). Now
  asks what makes the create succeed; distractors are a per-project and a per-region
  namespace. Lengths 67/64/67.
- Q2: "so the worker can rewrite buckets" → a plausible objectAdmin option. Lengths 72/68/63.
- Q3: the joke option (writes wait 24 hours) → the naive expectation, seven days at the
  lowest rate. Lengths 62/69/68.
- Q4: reworded ("for 15 minutes" described the bucket); same three designs. 67/66/68.
- Q5 added for goal 5: Autoclass against an age rule and a cold default class. 62/64/64.

## 4. Verification

- `npm run validate -- gcp/cloud-storage`: 0 errors, 0 warnings.
- `npm run content -- gcp/cloud-storage --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore` entries.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- `node -e`: 365 − 7 = 358; 604800 s = 7 days; 15 min = 900 s; no sentence over 25 words.
- Screenshots of all 10 steps at 1440×900 and steps 3, 5 and 9 at 390×844, written
  outside the repo (`--out`), read, nothing left in `shots/`.

## 5. Experiments worth keeping (read-only, anonymous)

```sh
curl -s -w '\nHTTP %{http_code}\n' https://storage.googleapis.com/invoices
# AccessDenied ... Anonymous caller does not have storage.objects.list access ... HTTP 403
# (the bucket exists: the name is taken, and a private bucket answers 403)
curl -s -w '\nHTTP %{http_code}\n' https://storage.googleapis.com/zz-anycourse-review-no-such-bucket-91827
# NoSuchBucket ... HTTP 404

# V4 query parameters with a made-up signer and signature, on a public bucket:
#   X-Goog-Date=<now>, X-Goog-Expires=900     → 403 SignatureDoesNotMatch
#   X-Goog-Expires=704800                     → 400 "Expires must be between 1 and 604800"
#   X-Goog-Date=20200101T000000Z (expired)    → 403 SignatureDoesNotMatch
```

The last line shows the signature is checked before the expiry, so a made-up signature
cannot show the expired case.

## 6. Open doubts

- **`400 ExpiredToken` was not observed**, only read in the XML status table; seeing it
  needs a URL signed with a real key.
- **Prices.** The pricing page did not render for the fetch tool. A search snippet gave
  $0.020 / $0.010 / $0.004 / $0.0012 per GB-month for Finland; with those, a 7-day snapshot
  costs about 3× more in Archive (365 days billed) than in Standard (7 days). Not verified
  for `europe-west1`, so the lesson gives no ratio.
- **Soft delete.** New buckets keep deleted objects for 7 more days and bill them (docs
  `soft-delete`), so a "7-day" snapshot is paid for 14 days in Standard. In Archive the total
  is still 365 days. Left out of the lesson.
- **Rapid storage** is a fifth class, for zonal buckets only (docs `storage-classes`). The
  lesson no longer says "all four classes" but does not mention it.
- **`Objects: move`** renames one object atomically within a bucket (docs
  `copying-renaming-moving-objects`). A prefix rename is still one operation per object,
  which is what #2 says ("usually as a copy plus a delete").
- **Secure-by-default organizations.** "Some organizations have the
  uniformBucketLevelAccess constraint enabled by default" (docs). In such an organization
  step 4 cannot happen to a new bucket.
- **Public access prevention** would also stop the step-4 leak. It is not in the ground
  truth and is not taught here.
- **`US (default)` in steps 1–2** is explained only in step 3.
- The `bucket` node id is reused for three different buckets (invoices, snapshots,
  returns); it slides between them. Left as it was.

## 7. Outside my files (not changed)

- `content/gcp/lessons/multi-region-dr.js` line 280: `Dual-Region GCS` box says
  `Turbo RPO 0 option`. Turbo replication is RPO 15 minutes.
- `content/gcp/facts/gcp-reference.json`: consider adding the defaults this lesson now
  leans on: bucket location `US` when unspecified, uniform bucket-level access off by
  default (gcloud/API) and locked after 90 days, V4 Signed URL maximum 604800 s, soft
  delete 7 days, turbo replication RPO 15 min, `constraints/storage.publicAccessPrevention`.
- `content/gcp/lessons/design-web-platform.js` (line 242) and
  `design-analytics-pipeline.js` (line 257) wrap `Signed URLs` and `Autoclass` in
  `<span class="term">` again; both are defined here first.
- `notes/gcp/plan.md` line 66 lists this lesson's metrics as "Storage $/TB, Retrieval fee,
  Min days"; the lesson uses Placement, Min days, Access guard, Cost shape.
