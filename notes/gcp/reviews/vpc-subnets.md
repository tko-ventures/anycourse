# Review notes: `gcp/vpc-subnets`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js` and `content/gcp/facts/gcp-reference.json`.
Evidence: local `gcloud` help (SDK 499.0.0, read-only) and the Google Cloud documentation pages
listed at the end. Only `content/gcp/lessons/vpc-subnets.js` and this file were edited.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#1–#6, the story contradicted its own rule.** `eu-subnet` was `10.10.0.0/24` in #1 and #3,
  then `10.10.0.0/28` in #4 ("someone sized it too tightly"), then "expanded" to `/24` in #5.
  A `/24` cannot become a `/28`: #6 itself teaches that a primary range never shrinks.
  → `eu-subnet` is `/28` from #1 (diagram, panels, #3 text "small on purpose"), fills in #4,
  grows to `/24` in #5 and `/22` in #6. (VPC docs: "the primary IPv4 range for the subnet can be
  expanded but not replaced or shrunk".)
- **Metric `EU free IPs` counted usable addresses, not free ones, and ignored running VMs.**
  #1/#3: 252 with two VMs drawn → **10** (12 usable in a /28 − 2 VMs). #5: 240 while the diagram
  shows 13 VMs running (`.2–.13` plus `.14`) → **239** (252 − 13). #6–#10: 1008 → **1007**
  (1020 − 13). Body text, panels, the fleet box and `changes` lines updated to match.
- **#2 metric: `EU free IPs 0` (red)** during a CIDR clash. Nothing ran out of addresses; an auto
  `/20` has 4,092 usable. → `—` (nimbus-vpc is off screen in that step), said so in `changes`.
- **#8–#10 metric: `IP ranges 4 → 2`.** The two secondary ranges added in #7 were silently
  dropped. → stays 4.
- **Metric labels that did not describe their values.** `Network hops` held `CIDR clash!`,
  `scale blocked`, `VPC-native`, `internal VIP` → label is now `Network status`. `VPC mode` held
  `custom (/28)`, `expanded /24`, `locked /22`, `primary + alias`, `private only`, `PGA enabled`;
  a VPC's mode is only auto or custom → values are now `custom` / `auto` / `custom…`, and the
  per-step story moved into `Network status` (`subnet full`, `widened to /24`, `/22, no shrink`,
  `pod IPs routable`, `no API path`, `private API path`).
- **#2: "an auto-mode VPC, a default network"** → the `default` network is one auto-mode VPC, not
  the definition of one. Scene was "partner VPC vs On-Prem / Auto VPC 2 / Warehouse LAN" with an
  on-prem LAN that happened to be `10.132.0.0/20`; now two teams' `default` auto-mode VPCs, both
  with `10.132.0.0/20` in europe-west1. **"peering & hybrid VPN reject overlapping IP blocks"** →
  peering fails; over VPN a route into a local range is ignored (a VPN tunnel is not refused).
  (Peering docs: "You can't connect two auto mode VPC networks by using VPC Network Peering";
  routes docs: "Google Cloud doesn't create a dynamic route if a Cloud Router sends a prefix that
  either exactly matches or fits within" a subnet route.)
- **#3: presented custom mode as a new VPC** although #1 already showed `nimbus-vpc` as custom.
  → "nimbus-vpc avoids the clash because it is custom mode". Added the real flag
  `--subnet-mode=custom` and that `gcloud compute networks create` defaults to auto
  (`gcloud compute networks create --help`: "If not specified, defaults to AUTO").
- **#4: "load balancers, health proxies or autoscalers claim addresses"** → VMs and internal
  load balancer addresses (health checks probe from Google ranges, they take no subnet IP).
  Added the real error, `IP_SPACE_EXHAUSTED` (Compute Engine API error reference).
- **#6: "can only expand to a larger mask"** → "a shorter prefix such as /24 → /22" (a /22 mask
  is the shorter one). "renaming a prefix" removed. Callout now says widening needs the
  neighbouring addresses to be unused.
- **#7: "Alias IP ranges, extra CIDR blocks attached to one subnet"** is the definition of a
  subnet *secondary range*. → two terms: **secondary ranges** (on the subnet) and **alias IP
  range** (a slice of one, on a node's network interface). Boxes `Alias: Pods/Services` →
  `Secondary: Pods/Services`. Callout no longer says "avoiding overlay NAT"; it now says Service
  IPs work only inside the cluster (GKE docs: "Service IP addresses are not routable within the
  cluster's VPC network").
- **#8: "Org Policy strips public IPs"** → the policy denies external IPs (constraint name in the
  panel). **"no internet route"** → the default route exists; the default internet gateway only
  serves VMs with an external IP. "drop silently" → "times out". Diagram no longer says `PGA off`
  one step before the term is introduced.
- **#9: "Point DNS to private.googleapis.com … or restricted.googleapis.com"** read as a required
  step. → Private Google Access works with the default API names and the default route; the two
  VIPs are optional and need private DNS. `(all Google APIs)` → `(most Google APIs)`. Cloud
  Storage box no longer says `internal VIP`. Added the real command to the panel. (Configure PGA
  docs: default domains "no special DNS configuration is required"; private: "Enables API access
  to most Google APIs and services"; "packets … remain within Google's network".)
- **#10:** recap bullets 3–5 rewritten to match the above.

Checked and left as they were: four reserved addresses in a primary range; `10.128.0.0/9` and
`10.132.0.0/20` for europe-west1; expansion without interruption and without undo;
`roles/compute.networkAdmin`; `199.36.153.8/30` and `199.36.153.4/30`; next-lesson title.

## 2. Learnability edits

- #1: "virtual private network" (reads as VPN) → "VPC network (Virtual Private Cloud)"; subnet
  defined in one sentence; region names next to Belgium/Iowa.
- #2: CIDR range and VPC Network Peering glossed where first used.
- #4: "When Black Friday tries to launch a 13th backend instance" → Nimbus Shop grows from 2 VMs
  to 12, VM 13 fails.
- #5: the `expand-ip-range` command is in the text and the panel; the two links into Fulfillment
  no longer share one path (`toShift ∓12`); the new VM's flow is a request, not a "response".
- #6: "EU Checkout Fleet · 1,008 free / 1,020" → "EU VM fleet · 13 VMs · 1,007 IPs free".
- #7: pods and GKE glossed (GKE is a later module).
- #9: `PGA` is expanded where the term is defined; step label `Private PGA` → `Private APIs`.
- Summary, goal 4 and the title of #7 now say "secondary ranges and alias IPs".
- `changes` lines rewritten wherever labels or metric values changed.

## 3. Quiz changes

- Q1: options reworded to plausible beliefs (internet between external IPs; a peering link).
- Q2: now asks why the two auto-mode `default` networks cannot peer; distractors replaced.
- Q3: "Checkout's primary subnet" → `eu-subnet`; the give-away distractor "overlapping /28 with
  identical gateway addresses" → "recreate the subnet as a /24 and move the VMs".
- New Q4 for goal 4 (pods, secondary range, alias IPs), which had no question.
- Q5 (was Q4): the right option no longer says "route via Google internal VIPs"; the tempting
  wrong option is now the optional `private.googleapis.com` DNS zone.
- Answer positions 0, 1, 2, 0, 1. Option lengths 65/66/70, 64/56/65, 66/65/64, 70/71/73, 60/61/53.

## 4. Verification

- `npm run validate -- gcp/vpc-subnets`: 0 errors, 0 warnings.
- `npm run content -- gcp/vpc-subnets --all`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- Numbers (`node -e`): usable = 2^(32−p) − 4 → /28 12, /24 252, /22 1020, /20 4092; free 12−2=10,
  252−13=239, 1020−13=1007; `.2–.13` is 12 addresses; `.14` is reserved in the /28 and usable in
  the /24; no overlap among 10.10.0.0/22, 10.20.0.0/24, 10.40.0.0/16, 10.41.0.0/20, 10.100.0.0/16
  and 10.128.0.0/9.
- Screenshots of all ten steps at 1440×900 and of #5 and #9 at 390×844, read and deleted.

## 5. Open doubts

- `regions-zones` #9–#10 draw the same two subnets as `10.10.0.0/20` and `10.20.0.0/20`; this
  lesson uses `/28` and `/24` (it needs a small subnet to fill). `firewalls-nat` already uses
  `10.10.0.0/22`, which matches this lesson's ending. Not changed (other file).
- `gke-architecture` still calls the secondary range "Alias IP range" and uses one `/14` for
  "pods & Services"; for that lesson's reviewer.
- New GKE clusters (Autopilot 1.27+, Standard 1.29+) take Service IPs from the Google-managed
  `34.118.224.0/20` by default, so the Services secondary range in #7 is optional there. The
  lesson's user-managed range is still valid; not mentioned in the text.
- #8 says the internet gateway "only serves VMs that have an external IP"; Cloud NAT is the
  other way out and is left to the next lesson on purpose.
- #7 body is 91 words and #9 is 76, so on a 900 px high window the callout scrolls.
- On #8 and #9 the link between Fulfillment and Cloud Storage is short, and its label is partly
  covered by the packet. Layout left as it was.

## 6. Sources

- `gcloud compute networks create --help`, `gcloud compute networks subnets create --help`,
  `gcloud compute networks subnets expand-ip-range --help` (SDK 499.0.0).
- docs.cloud.google.com/vpc/docs/subnets (reserved addresses, auto-mode ranges, no shrink)
- docs.cloud.google.com/vpc/docs/create-modify-vpc-networks (expansion, auto → custom is one-way)
- docs.cloud.google.com/vpc/docs/vpc-peering (overlap, auto-mode networks)
- docs.cloud.google.com/vpc/docs/routes (subnet routes versus static and dynamic routes)
- docs.cloud.google.com/vpc/docs/alias-ip and
  docs.cloud.google.com/kubernetes-engine/docs/concepts/alias-ips (secondary ranges, alias IPs)
- docs.cloud.google.com/vpc/docs/private-google-access and
  docs.cloud.google.com/vpc/docs/configure-private-google-access (domains, routing, DNS)
- docs.cloud.google.com/compute/docs/reference/rest/v1/errors (`IP_SPACE_EXHAUSTED`, from search)

## Second pass (2026-12-03)

Rechecked the first-pass fixes against current docs (fetched 2026-12-03), `gcloud` 499.0.0 help (read-only), and `node -e`. They still hold. No CIDR or free-IP number changed.

### Rechecks that stayed

- `eu-subnet` is `/28` from #1 (12 usable, 2 VMs, 10 free), full at 12 VMs in #4 (0 free), `/24` in #5 (252 − 13 = 239), `/22` in #6–#10 (1020 − 13 = 1007). `.2–.13` is 12 addresses; `.14` is reserved in the `/28` and usable after the `/24` expansion. A primary range never shrinks (subnets doc, 2026-11-10).
- Auto mode is one `/20` per region inside `10.128.0.0/9`; `europe-west1` is `10.132.0.0/20`. Peering of two auto-mode networks fails because the ranges overlap. Over VPN, a dynamic route into a local subnet range is not created (routes doc); the tunnel itself is not what the lesson says is refused.
- `gcloud compute networks create --subnet-mode` still defaults to `AUTO` (SDK 499.0.0). The same help text calls auto "the recommended selection"; the VPC docs say to avoid auto mode in production. The lesson follows the docs.
- Four reserved addresses are only on the primary range (first two and last two). Secondary ranges reserve none. `IP_SPACE_EXHAUSTED` is still the Compute Engine 400 when a subnet's IP space is exhausted.
- Secondary range is on the subnet; an alias IP range is a slice on the NIC. Service IPs are not routable on the VPC (GKE alias-IP doc). PGA on a subnet, default API names, and the default route `0.0.0.0/0` → default internet gateway are enough. `private.googleapis.com` is `199.36.153.8/30` (most APIs); `restricted.googleapis.com` is `199.36.153.4/30` (VPC-SC APIs only). PGA does nothing for a VM that already has an external IP. The internet gateway is not taught as a path for VMs without one; Cloud NAT stays in the next lesson.
- Red and `style: 'fail'` are only on the peering refusal, the exhausted `/28`, and the API timeout.

### Factual and glossary fixes

- **#1:** "reach each other privately" → "have a private route between them". Routing is what this lesson shows. On a custom VPC the implied rules are deny-ingress and allow-egress, so the packets do not arrive until a firewall rule allows them (`firewalls-nat` #1, same `10.10.0.2` and `10.10.0.3`). The diagram still draws the route.
- **#2:** "VPC Network Peering, a private link between VPCs covered later, Google Cloud refuses" → peering defined as a private link between two VPCs (a later lesson), and "Google Cloud refuses because the ranges overlap." (vpc-peering doc: you cannot peer two auto-mode networks.)
- **#3 changes:** the returning Storefront, Checkout API, and Fulfillment boxes were not named. They are on the `+` line now.
- **#7:** glossary sentence for alias IP range was "Each node receives a slice of the pod range as an alias IP range," which does not define it. → "An alias IP range is a slice of the pod range on the node’s network interface, and the VPC routes it to that VM."
- **#7 and #9:** "a later module" for GKE and for VPC Service Controls → "a later lesson." Both are lessons, not modules.

### Learnability

- #7 body 91 → 83 words. No sentence over 25 words. No quiz change (positions 0, 1, 2, 0, 1; Q5 options still 60/61/53).

### Verification

- `npm run validate -- gcp/vpc-subnets`: 0 errors, 0 warnings.
- `npm run content -- gcp/vpc-subnets`: 0 likely mistakes, 0 to review. No `checks.ignore`.
- `npm run facts -- gcp`: 0 names not in the ground truth.
- Numbers (`node -e`): usable = 2^(32−p) − 4 → /28 12, /24 252, /22 1020, /20 4092; free 10, 0, 239, 1007.
- Screenshots read: #1, #2, #4, #5, #6, #7, #8, #9 at 1440×900 and #7 at 390×844. No scene geometry changed after that, so they were not reshot. Deleted `/tmp/shots-vpc-subnets`.

### Open doubts

- The optional `private.googleapis.com` / `restricted.googleapis.com` path also wants a route and egress to `34.126.0.0/18` (configure-PGA table, 2026-11-10). DNS for the name is still the `/30`. Not added: #9's working path is the default names plus the default route, and the panel is already five lines.
- New GKE clusters (Autopilot 1.27+, Standard 1.29+) still default Service IPs to Google-managed `34.118.224.0/20`. The user-managed `10.41.0.0/20` is still valid. Left out so #7 stays one idea.
- #8/#9: the Fulfillment → Cloud Storage gap is about 101 px and the "times out" pill is about 69 px, so the fail ✕ sits on the label. No `labelAt` clears both the ✕ and the Cloud Storage box. Moving Fulfillment left puts it on the zone edge. Left as the first pass left it.
- Phone #7 pans to the new EU ranges, so the US subnet is off-screen until you pan. The zone subtitle fits the zone (about 35 px of gap). Not a clip of the label itself.

### Outside-file notes

- `regions-zones` #9–#10 now draw `10.10.0.0/28` and `10.20.0.0/24`, matching this lesson's start. The first-pass "/20" note is stale.
- `firewalls-nat` route panel uses `10.10.0.0/22` and `10.20.0.0/24`, matching this lesson's end. Its #1 then denies Storefront → Checkout with the implied ingress rule. Not edited.
- `hybrid-networking` still summarizes `nimbus-vpc` as `10.10.0.0/16`, which contains the EU `/22` but not `us-subnet` `10.20.0.0/24`. Not edited.

### Sources (this pass)

- `gcloud compute networks create --help`, `subnets expand-ip-range --help`, `subnets update --help` (SDK 499.0.0): default `--subnet-mode` AUTO; `--prefix-length` required and must be a shorter RFC 1918 prefix; `--enable-private-ip-google-access`.
- docs.cloud.google.com/vpc/docs/subnets (reserved addresses, auto-mode table, no shrink; updated 2026-11-10)
- docs.cloud.google.com/vpc/docs/vpc-peering (two auto-mode networks cannot peer)
- docs.cloud.google.com/vpc/docs/routes (dynamic route dropped when it fits a subnet route)
- docs.cloud.google.com/vpc/docs/configure-private-google-access and docs.cloud.google.com/vpc/docs/private-google-access (default domains, VIPs, no effect on external-IP VMs; updated 2026-11-10)
- docs.cloud.google.com/kubernetes-engine/docs/concepts/alias-ips (alias ranges, Service IPs not routable, `34.118.224.0/20`)
- docs.cloud.google.com/compute/docs/reference/rest/beta/errors (`IP_SPACE_EXHAUSTED`)
