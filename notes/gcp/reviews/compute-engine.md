# Review notes: `gcp/compute-engine`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js` and `content/gcp/facts/gcp-reference.json`.
Evidence: local `gcloud` help (SDK 499.0.0, read-only) and the Google Cloud documentation pages
listed at the end (downloaded 2026-12-02 and grepped as text; most say "Last updated
2026-12-01"). Only `content/gcp/lessons/compute-engine.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#2, #3: Storefront moved to `n4-standard-4` and kept its `pd-balanced` disk.** Impossible:
  "N4 doesn't support Persistent Disk or Local SSD" (general-purpose-machines, "Supported disk
  types for N4": Hyperdisk Balanced, Hyperdisk Balanced High Availability, Hyperdisk Throughput).
  → #2 moves to `n2-standard-4` (N2 lists zonal and regional `pd-balanced`); the callout and
  panel say N4 has no Persistent Disk. → #4 moves the VM to `n4-standard-4` together with the
  disk, and says the catalog is restored from a snapshot ("You can't directly change the type of
  an existing Persistent Disk volume. You must create a snapshot", modify-persistent-disk).
  E2 and N2 can use Hyperdisk Balanced only via the account team (footnote 1 on both lists), so
  staying on N2 was not an option either.
- **#2: E2, N2, N4 called "machine families".** They are machine *series* of the general-purpose
  machine *family* (same page). → term, title, short label, panel, goal and recap say "machine
  series". Panel numbers checked: E2 2–32 vCPUs, N2 2–128, N4 up to 80, N4 "5th generation
  Intel Xeon". "Titanium offload" and "DDR5" removed (true, undefined, not needed).
- **#4: "12,000 IOPS and 350 MiB/s" on `n4-standard-4`.** The VM caps Hyperdisk Balanced at
  30,000 IOPS and **240 MiB/s** (`n4-*-4`, hyperdisk-balanced, "performance limits when attached
  to an instance"). → 240 MiB/s, and the callout names the VM limit. "tune … dynamically … zero
  downtime" → "while the disk is attached, once every 4 hours" ("change the provisioned
  performance at most once every 4 hours").
- **#3: "IOPS and throughput scale per gigabyte", no numbers.** → the rule and the sum:
  `MIN(instance_limit, 6x + 3,000, 80,000)` (disks/performance), so 200 GB → 4,200 IOPS and
  12,000 IOPS needs 1,500 GB. A 4-vCPU N2 allows 15,000 `pd-balanced` IOPS, so the disk, not the
  VM, is the cap.
- **#5: "zonal disks live inside one building".** A zone is not a building. → "exists in one zone
  and attaches only to VMs in that zone". The callout repeated the body; it now says what a
  snapshot would and would not save.
- **#6: "Regional Persistent Disk" for a VM that is N4 with Hyperdisk.** "Regional Persistent
  Disk are supported on only E2, N1, N2, and N2D instances" (disks/performance). → the step
  teaches "regional disk" and names Hyperdisk Balanced High Availability (supported on N4); the
  callout says E2/N2 get the same from a Regional Persistent Disk. Goal 3, quiz and recap follow.
- **#6: "RPO = 0", "zero data loss", "< 2 ms cross-zone write hop".** RPO is first defined in a
  later lesson, the docs say "RPO is close to zero" for a disk that is still catching up, and the
  2 ms has no source. → "a write is acknowledged only when both replicas have it" ("acknowledges
  when both writes succeed", high-availability-regional-persistent-disk); tag `no write lost`;
  panel "a write waits for 2 zones". "double … cost" kept ("double the cost per byte").
- **#6: a `sync copy` link drawn to Replica b while zone b is down.** → dashed grey `sync paused`
  (replica state "out of sync", disk "degraded", about-regional-persistent-disk).
- **#7: "updating your app creates a new template version".** Templates have no versions. →
  "A template cannot be edited … create a new template" ("You can't update instance templates
  after they're created").
- **#7: the disk held the catalog, the text moved only "session state" out.** → catalog and
  sessions move to a shared database (box renamed from "Session Store").
- **#7–#9: cost 0.34 → 0.32 → 0.48 → 0.35 only works at $0.16 per VM (E2), never said.** → #7 says
  the template names the cheaper `e2-standard-4`. `node -e`: 2 × 0.16 = 0.32, 3 × 0.16 = 0.48,
  2 × 0.16 + 0.03 = 0.35.
- **#8: "autohealing uses health probes … to recreate crashed VMs".** A MIG recreates a crashed,
  stopped or preempted VM without any health check; autohealing is for an app that stops
  answering (instance-groups, "Automatically repairing failed VMs" vs "Application-based
  autohealing"). → text and panel say so. Storefront d was tagged `autohealed` and `autoscaled`
  at once; nothing was healed → `autoscaled`. The third VM got no traffic in the animation → flow
  added. CPU 34 → 45 is now derived: traffic doubles, 2 × 34 = 68 % on two VMs, 68 × 2 / 3 = 45 %
  on three, against a 60 % target.
- **#8, quiz Q4, recap: probe ranges (the point raised by `firewalls-nat` and `load-balancing`).**
  Checked on the page for MIG autohealing itself
  (instance-groups/autohealing-instances-in-migs, last updated 2026-12-01): "Health check probes
  come from addresses in the ranges 130.211.0.0/22 and 35.191.0.0/16, so make sure your network
  firewall rules allow the health check to connect", with `--source-ranges
  130.211.0.0/22,35.191.0.0/16` in the gcloud, Terraform and REST tabs. The load-balancing pages
  (health-check-concepts, firewall-rules) give `35.191.0.0/16` alone as the IPv4 probe source for
  load balancer backends and have no row for autohealing. The two sets of pages differ; for this
  lesson's subject the dedicated page names both. So the rule with both ranges stays, and the
  wording is now "the ranges Google lists for these probes" instead of a flat "probes come from".
  The `Health Prober` box showed only `130.211.0.0/22` (the range the other pages do not list) →
  `Google ranges`; both CIDRs are in the panel's firewall line.
- **#9, recap, goal, quiz: "Spot VMs save 60–91%".** The current page says "up to 91% discounts"
  (twice); no lower bound. → "up to 91% less". The example ($0.03 against $0.16) is 81 % off.
- **#9: "a 30-second preemption signal", "30 s ACPI signal".** By default there is no notice
  period: the ACPI G2 Soft Off signal starts a shutdown period that "is best effort and up to 30
  seconds" (a 120-second notice is an opt-in setting). → "a shutdown signal and at most 30
  seconds". "Configure a 30-second shutdown script" → a script that requeues the job within those
  30 seconds.
- **#9: cost 0.48 → 0.35 was shown as the Spot saving**, but it came from Storefront d
  disappearing without a word. → the text says the sale ends and the autoscaler returns to two
  VMs; the panel shows the sum. CPU load 38 → 34 (two VMs at normal traffic, as in #7). Metric
  `hybrid MIGs` (not a fault-tolerance value) → `autoheal + 2z`.
- **#9: link `peer` between the two Storefront VMs** (nothing it stood for) removed; shoppers now
  link to the Storefront MIG frame. The preempt link was `style: 'fail'` (packets die halfway),
  but the signal arrives → solid red. The job flow used `ack` ("response / ok") → `event`,
  legend "queued job". Unused legend entry `repl` removed.
- **#1: "disk attached over private fiber", "soldered inside the physical host".** → Persistent
  Disk defined here (first use; it was defined in #3): block storage reached over Google's
  network. Machine shape added (4 vCPUs, 16 GB, checked on the same page). The callout says
  prices in the lesson are rounded examples; none were checked against the price list.

Checked and left: `compute.googleapis.com`, `roles/compute.instanceAdmin.v1` (facts file);
`--force-attach` and `--disk-scope` (`gcloud compute instances attach-disk --help`), force-attach
"in less than one minute"; `--replica-zones` takes exactly 2 zones; zones b, c, d of
`europe-west1`; `--initial-delay`, `--health-check`, `--zones` on
`gcloud compute instance-groups managed create`; MIGs can run Spot VMs and recreate preempted
ones; the `next` pointer (lesson 13, `Cloud Run & Serverless Containers`).

## 2. Learnability edits

- Terms defined where first used: Persistent Disk (#1), machine series (#2), IOPS and throughput
  (#3), regional disk (#6), stateless and instance template (#7), managed instance group (#8).
- Every title now says what happens. Bodies are 49–62 words, longest sentence 20 words (recap
  22). Goals cut to one line each and `changes` lists shortened so body, callout and "What
  changed" fit the step card at 1440×900 (before, the list was cut off in most steps).
- Timeline labels: `VM families` → `VM series`, `Regional PD` → `2-zone disk`.
- The scene of #9 and #10 is one helper (`spotScene`) so the two cannot drift apart.

## 3. Quiz changes

All four questions rewritten and one added (machine series had none). The old wrong options
were jokes ("mirrors your local NVMe cache across every global region", "migrate stateful local
RAM across continents"), and old Q3 said shopper requests succeed while the firewall blocks the
ranges a load balancer also uses. New distractors are beliefs a half-informed reader holds
(any disk fits any series; IOPS still follow size; the second replica is asynchronous or
read-only; the autoscaler replaces VMs; Spot means slower hardware). Option lengths:
75/75/72, 75/76/75, 78/75/81, 84/85/82, 84/89/85. Answers: 1, 0, 2, 1, 0.

## 4. Verification

- `npm run validate -- gcp/compute-engine`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/compute-engine --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore`. (Two review items appeared on the way and were fixed in the text: "Hyperdisk"
  named in #2 before its definition in #4, and the unbreakable token
  `hyperdisk-balanced-high-availability`.)
- `npm run facts -- gcp`: 0 names not in `gcp-reference.json`.
- `node -e`: 3000 + 6 × 200 = 4200; (12000 − 3000) / 6 = 1500; 1500 − 200 = 1300; 34 × 2 = 68;
  68 × 2 / 3 = 45.3; costs as above; 1 − 0.03 / 0.16 = 81 %.
- Screenshots of all 10 steps at 1440×900 after the edits, and #8, #10 at 390×844; PNGs deleted.

## 5. Open doubts

- **Probe ranges**: see #8 above. Google's own pages disagree on whether `130.211.0.0/22` is a
  probe source; the firewall rule with both ranges is right on either reading.
- **Prices** ($0.16, $0.21, $0.26, $0.34 an hour; Spot $0.03) are illustrative and labelled so
  in #1. Not checked against the price list.
- **CPU load 88 % in #3** is explained as requests piling up behind the disk. Waiting for I/O is
  not CPU work in the strict sense; the metric is kept as the lesson's one load number.
- **Hyperdisk Balanced High Availability in `europe-west1`**: machine-series support for N4 is
  documented; I did not find a per-region availability table to confirm the region.
- **#6 shows the state after failover**, so the synchronous copy is never seen running. A step
  with both zones up would show the mechanism; it would make 11 steps and I left the structure.
- **#1 draws shoppers connecting straight to the VM**, although earlier lessons deny external IPs
  by policy and put a load balancer in front. Kept as the setup simplification.
- The autoscaler's 60 % target is presented as the configured target, not as a default: the
  local `gcloud` help for `--target-cpu-utilization` gives no default and I did not check one.

## 6. Needed outside this lesson (not changed here)

- `content/gcp/facts/gcp-reference.json`, `lb-health-check.cidrs`: the note could add that the
  MIG autohealing guide lists both ranges as probe sources, so nobody "corrects" this lesson
  from the load-balancing pages alone.
- `content/gcp/facts/gcp-reference.json` has no entries for machine series, disk types or Spot
  discounts, so `npm run facts` cannot guard them. Worth adding: N4 = Hyperdisk only; `pd-balanced`
  = 3,000 + 6 IOPS per GiB; Spot = "up to 91%"; Spot shutdown period = up to 30 s.
- `content/gcp/pages/cheatsheet.js` line 169 ("pair Instance Templates with autohealing and Spot
  VMs") is consistent; no change needed.

## Sources

- https://docs.cloud.google.com/compute/docs/general-purpose-machines
- https://docs.cloud.google.com/compute/docs/disks/performance
- https://docs.cloud.google.com/compute/docs/disks/hd-types/hyperdisk-balanced
- https://docs.cloud.google.com/compute/docs/disks/hd-types/hyperdisk-balanced-ha
- https://docs.cloud.google.com/compute/docs/disks/hyperdisks
- https://docs.cloud.google.com/compute/docs/disks/modify-persistent-disk
- https://docs.cloud.google.com/compute/docs/disks/modify-hyperdisks
- https://docs.cloud.google.com/compute/docs/disks/regional-persistent-disk
- https://docs.cloud.google.com/compute/docs/disks/about-regional-persistent-disk
- https://docs.cloud.google.com/compute/docs/disks/high-availability-regional-persistent-disk
- https://docs.cloud.google.com/compute/docs/instance-templates
- https://docs.cloud.google.com/compute/docs/instance-groups
- https://docs.cloud.google.com/compute/docs/instance-groups/autohealing-instances-in-migs
- https://docs.cloud.google.com/load-balancing/docs/health-check-concepts
- https://docs.cloud.google.com/load-balancing/docs/firewall-rules
- https://docs.cloud.google.com/compute/docs/instances/spot
- `gcloud compute instances attach-disk --help`, `gcloud compute disks create --help`,
  `gcloud compute instance-groups managed create --help`,
  `gcloud compute instance-groups managed set-autoscaling --help`,
  `gcloud compute instances create --help`
