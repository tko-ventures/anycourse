# Review: `ucp/location-omnichannel` — Store Locations, Operating Hours & Context

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/common/location/index.md` (§Capabilities, §Key Concepts, §Relationship to Other Capabilities, §Operating Hours, §Amenity, §Security & Privacy Considerations)
  - `docs/specification/common/location/search.md` (§Request Grammar, §Bounded Browse, §Spatial Relations — Distance & Serves, §Search Filters — Hours, Amenity Vocabulary, Item Availability Filter)
  - `docs/specification/common/location/lookup.md` (§Item availability refinement, §Partial success, §Batch limit applied)
  - `docs/specification/common/location/rest.md` & `docs/specification/common/location/mcp.md`
  - `docs/specification/shopping/extensions/fulfillment.md` (§Business Location Destination, §Selection and Location Identity, `fulfills_to`)
  - `source/schemas/common/{location_search,location_lookup}.json`, `source/schemas/common/types/{location,location_distance,location_filter,location_serves,location_summary}.json`, `source/schemas/shopping/fulfillment.json`, `source/schemas/shopping/types/{fulfillment_destination_filter,location_destination}.json`
  - `content/ucp/facts/ucp-v2026-08-25.json`

## Findings & Fixes

1. **Removed em dash in `#step 2` `changes` (`location-omnichannel.js` line 154):**
   - *Before → After:* `'~ Nearest km — → 0.5'` → `'~ Nearest km unset → 0.5'`. Eliminates the only em dash (`—`) across all 15 written UCP lessons while keeping the `km: null` → `0.5` transition clear.
2. **Nonstandard wording on unhonorable `distance.max` (`#step 4`, line 271):**
   - *Before → After:* `'an unhonorably large <code>max</code>'` → `'a <code>max</code> it cannot honor'`, aligning with `location/search.md` (`"A Business that cannot honor a supplied distance.max ... MUST reject the request"`).
3. **Panel vs prose phrasing consistency on omitted `hours[]` (`#step 5` `hoursPanel`, line 365):**
   - *Before → After:* `'! no hours[] = unknown, not open'` → `'! no hours[] = unknown schedule'`, avoiding apparent contradiction on the same step with line 329 (`"omitted hours means unknown, not closed"` from `location/index.md` line 113).
4. **Explicit prefix truncation on well-known amenity key (`#step 7` `amenPanel`, line 489):**
   - *Before → After:* `'+ amenity.shopping.in_store_pickup'` → `'+ ...amenity.shopping.in_store_pickup'`, making the `dev.ucp.` prefix omission explicit in the compact panel.
5. **Avoided forward term phrasing two lessons early (`#step 8`, line 509):**
   - *Before → After:* `'Cart-to-checkout conversion carries that <code>context</code> forward.'` → `'Converting a cart to checkout carries that <code>context</code> forward.'`, because `<span class="term">cart-to-checkout conversion</span>` is formally defined two lessons later in `cart-lifecycle.js` (`#step 7`).

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - **Location discovery (`#step 3`, `#step 7`):** `dev.ucp.common.location.search` (`POST /locations/search`, `search_locations`) and `dev.ucp.common.location.lookup` (`POST /locations/lookup`, `lookup_locations`), hiding internal dark hubs, `inputs[]`, `batch_limit_applied`, reverse-DNS `amenities{}` with required `description`, and independent AND evaluation of `filters.amenities` and `filters.items` verified against `location/index.md`, `location/search.md`, `location/lookup.md`, and `location_lookup.json`.
  - **Spatial relations (`#step 4`, `quiz 1`):** Explicit `distance` (`center` WGS 84 + inclusive `max: 2000` m, unrounded shortest WGS 84 geodesic, no `center` inference from `context`/IP/`serves`, reject rather than clamp unhonorable `max`), one-entry `serves` (`point` or coarse `address`), `query` unable to relax explicit predicates, and consistent SF store distances (`517 m` → `0.5 km`, `798 m` → `0.8 km`, `4274 m` → `4.3 km`) verified against `location/search.md`, `location_serves.json`, and `node -e`.
  - **Operating & exception hours (`#step 5`–`#step 6`, `quiz 2`):** Verified with `Intl.DateTimeFormat` that `2026-05-25T23:30:00Z` maps to `Monday, May 25, 2026, 16:30 PDT` in `America/Los_Angeles` (Memorial Day); canonical store `timezone`, `[opens, closes)`, `closes < opens` overnight, `00:00–23:59` full local day, invalid equal bounds, midnight authority of `exception_hours[]`, full closure on omitted `opens`/`closes`, split shifts on identical bounds, and non-authoritative `title` verified against `location/index.md`.
  - **Shopping correlation & fallback (`#step 8`–`#step 9`, `quiz 3`, `quiz 4`):** `context.location`, `filters.fulfills_to.location` precedence (`fulfillment_destination_filter.json`), `methods[].location`, `selected_destination_id` revalidation leaving Checkout unchanged with a `recoverable` error rather than silently substituting stores, coarse-by-default hints, coordinate log truncation, and `filters.items` rate limiting verified against `fulfillment.md` and `location/index.md`.
- **Cross-lesson & style:**
  - `<span class="term">` terms (`location capability`, `operating hours`, `exception hours`, `amenity`) have zero duplicate definitions across Lessons 1–15.
  - `summary` (103 chars ≤ 110), `short` labels (`[9, 13, 12, 12, 13, 10, 9, 13, 8, 5]` ≤ 13), word counts (`47`–`84`), zero em dashes, typographic apostrophes in prose, shared cast icons/tones (`Maya` `user`/`slate`, `Compass` `globe`/`blue`, cafés `box`/`teal`, `Hearth & Roam` `cart`/`orange`), and `next` callout pointing to `Catalog Feeds, Recommendations & Ask (Draft)` match `content/ucp/subject.js`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[1, 0, 2, 3]`, balanced option lengths `[91–105, 88–114, 90–109, 89–98]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/location-omnichannel (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10`), mobile dark PNG (`4.dark`, `--size 390x844`), and re-shot PNGs (`5`, `7`, `8`): clean layout, readable labels, zero overlaps; deleted all generated `shots/ucp--*.png`.
