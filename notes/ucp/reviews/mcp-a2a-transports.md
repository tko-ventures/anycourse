# Review: `ucp/mcp-a2a-transports` — AI-Native Transports: MCP & A2A Bindings

- **Reviewer:** Independent technical review against `Universal-Commerce-Protocol/ucp` (`v2026-08-25`)
- **Primary sources checked:**
  - `docs/specification/overview/index.md` (§Services, §Transport Layer — MCP & A2A, §Negotiation Protocol — Error Codes & Transport Bindings)
  - `docs/specification/shopping/checkout/mcp.md` (§Protocol Fundamentals, §Tools, §Error Handling, §Message Signing, §Implementation)
  - `docs/specification/shopping/checkout/a2a.md` (§Transport Discovery, §Header Mapping Reference, §A2A Interactions, §Request Idempotency, §Checkout Functionality, §AP2 based Checkout Completion)
  - `docs/specification/signatures.md` (§MCP Transport)
  - `source/services/shopping/mcp.openrpc.json` (13 methods, `meta` requirements)
  - `source/schemas/transports/{mcp_tool_call,a2a_message}.json`
  - `notes/ucp/lab.md` (§3 REST & MCP Equivalence)

## Findings & Fixes

1. **Diagram box subtitle clipping on `Shared UCP Core` (`#step 1`, `#step 3`, `#step 7`, `#step 8`, `#step 9`, `#step 10`):**
   - *Visual evidence:* Desktop PNGs (`ucp--mcp-a2a-transports--1.png`, `--8.png`, `--9.png`, `--10.png`) showed the `sub: 'totals · caps · 7470¢'` line touching/clipping against the right border of the `Shared UCP Core` box (`core` helper).
   - *Before → After:* Shortened `core` helper's default `sub` from `'totals · caps · 7470¢'` to `'caps · 7470¢'` (leaving `#step 4` `'negotiate + execute'` and `#step 5` `'7470¢ · 0 drift'` auto-sized cleanly). Re-inspected `--1.png`, `--8.png`, `--10.png`: generous right margin inside the box with zero clipping.
2. **`#step 9` `changes` accuracy:**
   - *Before → After:* `'+ Edge overhead tags on MCP and A2A edges & Edge Cost panel'` → `'+ Multi-Transport Edge Trade-Offs panel'`, `'~ MCP/A2A edges & core tag warn on adapter/trust costs'` because `mcpEdge`/`a2aEdge` changed tone/sub rather than receiving pill tags, while `core` gained the amber warning tag.

## Verified Without Changes

- **Protocol facts & arithmetic:**
  - **Shared core totals (`#step 1`–`#step 2`, `#step 6`, `#step 8`):** Kettle (`6500¢`) + beans (`1800¢`) = `8300¢`; `ROAST10` (`10%`, `830¢`) → `7470¢` (`8300 - 830 = 7470`); illustrative 3-silo parity `1/3 ≈ 33%` verified with `node -e` and `notes/ucp/lab.md`.
  - **MCP OpenRPC binding (`#step 3`–`#step 4`, `quiz 1`):** `transport: "mcp"`, `mcp.openrpc.json` defining `13` shopping methods (`create_checkout`, `get_checkout`, `update_checkout`, `complete_checkout`, `cancel_checkout`, `create_cart`, `get_cart`, `update_cart`, `cancel_cart`, `search_catalog`, `lookup_catalog`, `get_order`, `get_product`), `info.version` as release metadata only (`overview/index.md` line 226), `tools/call` wrapping (`params.name`, `params.arguments`, `meta["ucp-agent"].profile`), `meta["idempotency-key"]` required on exactly `complete_checkout`, `cancel_checkout`, and `cancel_cart` (`mcp.openrpc.json`), and top-level `arguments.id` (forbidding `checkout.id`) verified against `mcp.md`, `mcp.openrpc.json`, and `mcp_tool_call.json`.
  - **Streamable HTTP & dual output (`#step 5`–`#step 6`, `quiz 2`, `quiz 3`):** Streamable HTTP `POST` framing, RFC 9421 signing with raw-byte `Content-Digest` (no JCS canonicalization), operation-based `Idempotency-Key`, primary HTTP status codes paired with JSON-RPC `error.code` (`-32001` discovery/version, `-32000` auth/409/429/503 with `error.data.retry_after`, `-32600` digest/alg, `-32603` 500), and JSON-RPC `result` (`HTTP 200`) carrying `structuredContent` (`outputSchema`) + compatibility `content[]` for `capabilities_incompatible` and `out_of_stock` verified against `overview/index.md` §Error Codes, `mcp.md` §Error Handling, and `signatures.md` §MCP Transport.
  - **A2A Agent Card & DataParts (`#step 7`–`#step 9`, `quiz 4`):** `transport: "a2a"` → `/.well-known/agent-card.json`, extension URI `https://ucp.dev/2026-08-25/specification/reference` with `params.capabilities`, `UCP-Agent` + `X-A2A-Extensions` headers, `message/send`, `contextId` + terminal `taskId` reset + `messageId` retry deduplication, `DataPart` keys (`action`, `a2a.ucp.checkout`, `.payment`, `.signals`), and AP2 `ap2.merchant_authorization` / `ap2.checkout_mandate` verified against `a2a.md` and `a2a_message.json`.
- **Cross-lesson & style:**
  - `<span class="term">` terms (`Model Context Protocol`, `Streamable HTTP`, `structuredContent`, `Agent2Agent`) have zero duplicates across Lessons 1–11 (note: transport acronyms `MCP` and `A2A` were introduced in Lesson 1 `why-ucp`).
  - `summary` (101 chars ≤ 110), `short` labels (`[13, 11, 11, 10, 12, 11, 11, 12, 10, 5]` ≤ 13), word counts (`66`–`92`), zero em dashes, typographic apostrophes in prose, and `next` callout pointing to `Embedded Protocol (EP): Delegated Checkout UI` match `content/ucp/subject.js`.
  - Note on cast icon: lesson-specific `Travel Agent` uses `icon: 'users', tone: 'teal'` to distinguish the third-party concierge visually from `Compass Web` (`globe`/`blue`) and `Compass LLM` (`phone`/`blue`), while keeping fixed cast (`Compass`, `Hearth & Roam`) aligned with `notes/ucp/plan.md`.
- **Quiz:** 4 scenario-grounded questions (`answer` indices `[1, 2, 0, 3]`, balanced option lengths `[81–97, 78–90, 99–108, 95–104]`), accurate `why` explanations.

## Verification

- `npm run validate -- ucp` → `ucp/mcp-a2a-transports (10 steps)`: 0 errors, 0 warnings.
- `npm run facts -- ucp` → 0 unknown names.
- `npm run content -- ucp --all` → 0 likely mistakes (`!`), 0 review items (`·`).
- Inspected all 10 desktop PNGs (`1`–`10` + re-shot `1, 8, 10`) and mobile dark PNG (`8.dark`, `--size 390x844`), then deleted all generated `shots/ucp--*.png`.
