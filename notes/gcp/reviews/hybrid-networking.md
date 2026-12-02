# Review notes: `gcp/hybrid-networking`

First pass, 2026-12-02. Reviewed against `docs/REVIEW.md`, `docs/AUTHORING.md`,
`docs/GROUND-TRUTH.md`, `content/gcp/subject.js`, `content/gcp/facts/gcp-reference.json` and the
notes of the three earlier Networking lessons. Evidence: local `gcloud` help (SDK 499.0.0,
read-only) and the Google Cloud documentation pages listed at the end, fetched on that date.
Only `content/gcp/lessons/hybrid-networking.js` and this file were edited. Almost every step
changed, so the file was replaced once and then corrected with small edits.

## 1. Factual errors fixed (`#step: before → after (evidence)`)

- **#9, #10: "Cloud Router, a BGP control plane under `networkconnectivity.googleapis.com`"**, and
  the panel line "networkconnectivity.googleapis.com tracks hybrid spokes". Cloud Router is a
  Compute Engine resource (`gcloud compute routers create`: "create a Compute Engine router");
  the facts file itself says `networkconnectivity.googleapis.com` is Network Connectivity
  Center, which the lesson never teaches. → the API name is gone from the lesson.
- **#9, #10: packets were drawn flowing Checkout → Cloud Router → warehouse.** Cloud Router
  forwards nothing (Cloud Router overview: "Cloud Routers don't provide packet routing or
  forwarding capability"). → two paths: a dashed BGP session between Cloud Router and a
  warehouse router (route packets), and the data path Checkout → HA VPN gateway → Warehouse ERP.
  Panel line: "Cloud Router : BGP sessions only, forwards no packets".
- **#9, quiz Q4: "Cloud Interconnect fiber (10/100 Gbps)".** Dedicated Interconnect circuits are
  now 10, 100 or 400 Gbps (Dedicated Interconnect overview: "1 x 400-Gbps (400 Gbps) circuit up
  to 8 x 400-Gbps"); the local SDK from 2024 still lists only `LINK_TYPE_ETHERNET_10G_LR` and
  `100G_LR`. → "a dedicated circuit carries 10, 100 or 400 Gbps"; the quiz says "10 Gbps or more".
- **#9: "HA VPN … (99.99% SLA)" without a condition.** → "with a tunnel on each of its two
  interfaces" (HA VPN topologies: "configure at least one tunnel on each HA VPN gateway
  interface"). Added that Interconnect "doesn't encrypt traffic by default" (Interconnect
  overview). "lower egress" removed from the text (true per the overview, but no room to explain).
- **Metric `CIDR conflicts` did not match the story.** #1 drew both VPCs as `10.10.0.0/20` with
  the metric at 0; #2 said 2 for one overlapping pair; #5 said 1 for a hypothetical "Partner
  Warehouse" that was not in the diagram; #7 said 3 with one overlapping VPC and "50+ tenant
  VPCs" drawn. → the metric counts overlapping pairs that block a link: — (ranges not shown), 1,
  0, 0, 0, 0, 1, 0, 0, 0. #1 no longer shows ranges; #2 reveals them.
- **Metric `Transitive?` held `scoped` (#8) and `BGP dynamic` (#9, #10)**, which do not answer
  the question. → `n/a` before any peering, `no` from #4 on. Still true for a PSC endpoint
  (endpoint access table: "VPC Network Peering access: No") and for private services access.
- **Metric `Private hops` held `blocked overlap`, `managed peer`, `1 hybrid BGP`…** → label
  `Private path`, values `none`, `same VPC`, `peering`, `no route A → C`, `managed peering`,
  `refused`, `PSC endpoint`, `VPN / Interconnect`. `Topology` values `drift + clash`,
  `peering wall`, `Private PSC`, `Hybrid + PSC` → `isolated VPCs`, `peering chain`,
  `many peerings`, `PSC`, `hybrid`.
- **#3: zone label "Host Project: nimbus-net-host (roles/compute.xpnAdmin)"** read as a role on
  the host project. Shared VPC Admin is granted "for the organization or one or more folders"
  (Shared VPC overview). → role moved to the callout with that scope. Link label "same VPC
  fiber" → "internal IPs". "Cloud Run … inside shared subnets" dropped from the panel (the
  overview page does not cover it); "a team can be limited to its own subnet" added (Network
  User role "to either the whole host project or select subnets").
- **#4: "private RFC 1918 routing", "matching peering configs".** → peering exchanges subnet
  routes; "each side creates its own half, and the peering turns active only when both match"
  (`gcloud compute networks peerings create --help`: "Peering will be active only when the
  configuration from both sides matches"). Callout now states that firewall rules are not
  shared (peering page: "doesn't exchange VPC firewall rules or firewall policies").
- **#4–#9: a VPC shown as "10.10.0.0/16".** A VPC network has no range; its subnets do. → zone
  sub "subnets in 10.10.0.0/16"; the Host VPC is named `nimbus-vpc`, not after its project.
- **#5: "packets drop immediately … if Partner Warehouse also uses 10.10.0.0/16, direct peering
  fails too".** Two ideas, a party that is not drawn, and Partner BI labelled `10.30 / 10.10?`.
  → one idea: A has no route to C (peering page: "VPC Network Peering does not provide
  transitive routing"). The overlap limit moved to #4 (rule) and #7 (case). `Partner BI` was
  tone red and "unreachable"; it is a healthy network, now slate with a red tag `no route from A`.
- **#5 callout: "(N*(N-1)/2)"** kept as a worked number: `node -e "console.log(10*9/2)"` → 45.
- **#6: "Private Service Access"** → the product is "private services access". Added the two
  consequences of it being a peering (PSA page: "because VPC Network Peering isn't transitive, a
  private connection isn't available to peered VPC networks"; Shared VPC: "create the allocated
  IP range and private connection in the host project").
  `gcloud services vpc-peerings connect --help`: `--service` default
  `servicenetworking.googleapis.com`.
- **#7: "50+ tenant VPCs", "peering group quotas", link `peer cap` drawn as failed.** The fleet
  was a producer's problem told from the consumer's side, and no number is exceeded in the
  story. → 30 partner VPCs "in this example", a dashed amber link "one peering each", and the
  real quota named without a number (VPC quotas: "Peerings per VPC network"). The acquired
  company's box was red although it is Billing (green in the plan); now green with a red tag.
- **#8: endpoint `10.10.5.10` "inside its own subnet" while Checkout was `10.10.1.5` in
  `10.10.1.0/24`.** → subnets renumbered (see continuity), Checkout is `10.10.5.5`. Flow kind
  was `token` (legend "BGP / endpoint") for ordinary requests → `http`. "scales to hundreds of
  VPCs" removed (not checked). Producer approval added
  (`gcloud compute service-attachments create --help`: `--connection-preference`
  `ACCEPT_AUTOMATIC` / `ACCEPT_MANUAL`, `--consumer-accept-list`, `--nat-subnets`,
  `--producer-forwarding-rule`).
- **#2: link "drifted rules" from Storefront to Analytics** with red packets: no such
  connection exists. Removed; the drift is a tag on Analytics. "NAT costs" removed (not checked).
- **`changes`** rewritten in every step to match the scenes and the new metric values.

Continuity with the earlier Networking lessons:

- `Analytics VPC 10.20.0.0/16` overlapped `us-subnet 10.20.0.0/24` of `nimbus-vpc`
  (vpc-subnets, firewalls-nat), so the peering in #4 would have been refused. → `10.30.0.0/16`;
  Partner BI moved to `10.60.0.0/16`.
- Shared subnets `10.10.0.0/24` and `10.10.1.0/24` sat inside `eu-subnet 10.10.0.0/22`.
  → `store-subnet 10.10.4.0/24`, `checkout-subnet 10.10.5.0/24`.
- PSA range `10.50.0.0/20` → `10.88.0.0/20`, Cloud SQL `10.88.0.3`, the address
  `cloud-sql-alloydb` already uses. Warehouse `10.100.0.0/16` matches vpc-subnets #3.
- `node -e` overlap check of 10.10.0.0/22, 10.10.4.0/24, 10.10.5.0/24, 10.20.0.0/24,
  10.30.0.0/16, 10.40.0.0/16, 10.41.0.0/20, 10.60.0.0/16, 10.88.0.0/20, 10.100.0.0/16,
  10.200.0.0/16: none overlap (different second octets, except the three inside 10.10).

Checked and left as they were: `roles/compute.xpnAdmin`; `servicenetworking.googleapis.com`;
host and service project roles; overlap refuses a peering; PSC NAT and one-way connections
(PSC overview: "Traffic between consumer and producers uses NAT", "unidirectional"); HA VPN is
BGP only ("Only dynamic routing (BGP)"); next-lesson title.

## 2. Learnability edits

- Terms defined where first used: host project, service project, VPC Network Peering,
  non-transitive, private services access (PSA), service attachment, endpoint, Cloud Router,
  BGP. Removed undefined "RFC 1918", "SaaS", "consumer VPCs", "spokes", "microservice".
- Node ids are now the same thing in every step (`store`, `chk`, `ana`, `hostZ`, and one panel
  `info`), so boxes slide instead of vanishing. Steps 9 and 10 share one `hybrid()` scene.
- Box labels were "Storefront Proj / nimbus-store" inside a zone "Project: nimbus-store";
  now the workload, with its VPC or IP as sub. Analytics is violet, as in the plan.
- Bodies 50–65 words (recap 119), no sentence over 25 words, titles mostly one line, callouts 14–22 words,
  so title, body and callout fit the step card at 1440×900.
- Summary rewritten to fit one line (102 characters); goals reworded to match the steps;
  legend labels now say what the packets are.
- Step 9 chapter `solution` → `technique` (no problem precedes it).

## 3. Quiz changes

All four rewritten, one added (private services access had none). Old distractors were not
beliefs anyone holds ("auto-mode VPCs so Google merges routes", "IAP TCP tunneling over
35.235.240.0/20 only", "all three VPCs reuse the same CIDR"). New ones: a peering mesh, network
tags in one project, a firewall rule creating a route, peering with partial routes, private
services access for a partner, HA VPN where latency must not depend on the internet.
Answers 2, 0, 1, 0, 2. Option lengths 65/59/64, 68/67/64, 61/67/62, 68/64/66, 58/56/59.

## 4. Verification

- `npm run validate -- gcp/hybrid-networking`: 10 steps, 0 errors, 0 warnings.
- `npm run content -- gcp/hybrid-networking --all`: 0 likely mistakes, 0 to review. No
  `checks.ignore`.
- `npm run facts -- gcp`: 520 mentions, 0 unknown names (526 before: this lesson dropped six).
- Screenshots of all 10 steps at 1440×900 (before and after) and step 8 at 390×844, read and
  deleted.

## 5. Open doubts

- **Peerings-per-network quota:** the VPC quotas page names it without a default; a Composer
  page says 25, raisable. The lesson gives no number.
- **`Transitive? no` for hybrid links (#9):** true by default; custom route export over a
  peering, or Network Connectivity Center, can give on-prem transit. Neither is taught.
- **Network Connectivity Center** (hub and spokes, the usual answer to non-transitive peering
  at scale) is not in the lesson. Worth one line in `design-landing-zone`.
- **#3 and #4 hide Analytics and Storefront in turn** (canvas width); `changes` says so.
- **"What changed" needs a scroll** in steps with a two-line title at 1440×900. Body and
  callout always fit.
- **#1 `CIDR conflicts` shows —**, since the ranges are revealed in #2.
- **The story starts over with per-team projects and VPCs**, while lessons 8–10 run one
  `nimbus-vpc` with `eu-subnet`/`us-subnet`. Ranges no longer collide, but the lesson does not
  explain how the old subnets relate to the new shared ones.
- "renumbering a live network is slow and risky" and "30 partners" are illustrative.

## 6. Outside my files (not changed)

- `content/gcp/facts/gcp-reference.json`: optional additions if later lessons want to name
  them: `roles/compute.networkUser` (Service Project Admin on a host project or subnet).
  Nothing is required for this lesson.
- `content/gcp/pages/cheatsheet.js` line 49 and `content/gcp/lessons/cloud-sql-alloydb.js`:
  "Private Service Access" → the product name is "private services access".
- `content/gcp/lessons/design-landing-zone.js`: draws `roles/compute.xpnAdmin` as the host
  project zone's sub (it is granted on the organization or a folder), and uses shared subnets
  `10.10.0.0/22` and `10.10.4.0/22`, which differ from this lesson's `10.10.4.0/24` and
  `10.10.5.0/24`. For that lesson's reviewer.

## Sources

- https://docs.cloud.google.com/vpc/docs/shared-vpc
- https://docs.cloud.google.com/vpc/docs/vpc-peering
- https://docs.cloud.google.com/vpc/docs/quota
- https://docs.cloud.google.com/vpc/docs/private-services-access
- https://docs.cloud.google.com/vpc/docs/private-service-connect
- https://docs.cloud.google.com/vpc/docs/about-accessing-vpc-hosted-services-endpoints
- https://docs.cloud.google.com/network-connectivity/docs/router/concepts/overview
- https://docs.cloud.google.com/network-connectivity/docs/vpn/concepts/overview
- https://docs.cloud.google.com/network-connectivity/docs/vpn/concepts/topologies
- https://docs.cloud.google.com/network-connectivity/docs/interconnect/concepts/overview
- https://docs.cloud.google.com/network-connectivity/docs/interconnect/concepts/dedicated-overview
- `gcloud compute shared-vpc --help`, `gcloud compute shared-vpc associated-projects add --help`,
  `gcloud compute networks peerings create --help`, `gcloud services vpc-peerings connect --help`,
  `gcloud compute service-attachments create --help`, `gcloud compute routers create --help`,
  `gcloud compute vpn-gateways create --help`, `gcloud compute interconnects create --help`,
  `gcloud compute addresses create --help`
