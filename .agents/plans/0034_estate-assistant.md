---
date: 2026-12-28
title: Ask Graffiti about estate files and records
status: proposed for future consideration. No implementation or deployment approved
---

## Decision

Start with private, read-only chat for signed-in estate members. A member looking at a PDF can ask “What is excluded from this warranty?”, follow up with “Does that include labour?” and open the cited page. Later, “Have we had this problem before?” can search other eligible files and issues. Keep public signing, sharing, bidding and support impersonation sessions out of scope.

Try one Cloudflare Agents SDK agent per private conversation, using the AI SDK for the model and tool loop. Use the agent if the integration test below passes. The first release can also run as an ordinary request with Postgres history. There is no need for a separate Worker, an MCP server or an agent per tool.

## What Void supports

Checked the published `void@1.20.0` package pinned by [Graffiti](../../apps/graffiti/package.json), including its guides and `dist/runtime/durable/index.mjs`. [CI](../../.github/workflows/ci.yml) deploys with `--platform void`. The following applies to that target.

- [Native Durable Objects](https://void.cloud/guide/durable-state#native-durable-object-classes) explicitly support Cloudflare Agents subclasses. Default-export a `defineDurableObject` definition from `apps/graffiti/durable-objects/estate-chat.ts`. Void discovers the binding, exports the original class and provides a typed `.get(name)` stub. Use a single stable class with many named instances. The platform limit of 32 classes per project includes removed classes and WebSocket routes. Preserve generated `void.lock.json` migrations in order. Rollback retains stored data.
- [Workers AI](https://void.cloud/guide/ai) can expose a named binding through `cloudflare.ai`. Test [Cloudflare’s createAI adapter](https://developers.cloudflare.com/workers-ai/configuration/ai-sdk/) against the platform-proxied binding. The platform supports `run()` but restricts some other methods. The existing [Gemma helper](../../packages/server/src/ai/gemma.ts) expects a single structured answer. Leave it intact.
- [AI Search](https://void.cloud/guide/ai-search#void-platform) needs separate platform enablement. Declaring the binding on an unprepared platform breaks deployment even when the UI is disabled. Each project gets one isolated namespace. At most 100 projects per platform can use search. Direct R2 and D1 indexing are unavailable on this target. Use explicit item uploads. Under [plan 0030](0030_many-estates-and-admin-app.md), budget for one project per estate and check capacity before expanding.
- Framework support is verified. The deployed platform version, enabled capabilities, compatibility with a chosen [Agents SDK](https://developers.cloudflare.com/agents/) release and end-to-end streaming remain unverified.

## 1. Prove the runtime before committing to it

1. Recheck installed Void docs and pin compatible Agents SDK, AI SDK and provider versions. The native agent needs a class. Agree on a narrow exception to the repository’s no-classes rule for the framework entry point only. Keep tools and domain logic functional. If the rule stays unchanged, use the request-based option below.
2. In an isolated local worktree, register one native object and a fake model with one read tool. Run type generation, inspect the inferred binding and migrations, and exercise a real authenticated request through Void. Verify incremental delivery, cancellation, reconnect, concurrent submissions and history after restart. Test that an unauthorised request cannot reach the object. Avoid assuming the SDK’s default URL router runs inside Void.
3. Verify database access, server setup and viewer checks inside a tool call without relying on the original request context. Check that the model adapter can stream a tool call and consume its result. Use synthetic fixtures locally. With separate owner approval for any remote resources, configuration and deployment, repeat on a disposable Void project with the same platform version. Confirm platform support before adding bindings to CI.
4. If lifecycle, routing or binding support fails, use the [AI SDK tool loop](https://ai-sdk.dev/docs/agents/building-agents) in a Void handler with private Postgres messages and existing jobs. Keep the same tools, authorisation, UI and evaluation cases. Defer resumable execution. If only AI Search is unavailable, keep selected-file chat and existing keyword search.

## 2. Ship one useful conversation

- Put the feature in `apps/graffiti/src/tools/assistant`. Start in the open file panel. Reuse the PDF viewer and existing UI components. Mirror changed screens in design and update /ui for shared additions. Show the selected file version, progress, stop, retry and a clear answer when evidence is missing.
- Use fate for thread metadata, listing, reading and deletion, with owner rules and active estate membership. Store ownership, lifecycle and usage in Postgres. Keep one transcript in the object’s SQLite storage, reached through its stub. Derive its stable name server-side from estate, user and opaque thread ID after verifying ownership. Do not expose a generic agent router.
- Use a same-origin authenticated streaming POST under `routes/api/assistant` only for the response stream fate cannot carry. Register the same-site guard, rate limit, validate input with Zod, disable caching and reject duplicate turn IDs. Start with HTTP streaming. Add WebSockets only if simultaneous clients need live updates.
- Pass the verified viewer to small read tools. Recheck membership and named permissions at each read, including when resuming. Never accept estate identity, arbitrary storage keys, SQL or credentials from model arguments. Return only the fields required. Treat uploaded content as untrusted evidence. No external actions, signing links or general web access.
- Start with `readFile` for the selected version. [Upload extraction](../../apps/graffiti/src/tools/files/read-upload.ts) stops after eight seconds and [search text](../../apps/graffiti/src/tools/files/search-text.ts) is browser-supplied, flattened and capped at 400,000 bytes. Verify passages against the stored PDF and retain page boundaries before offering page citations. Label partial coverage, scans and unsupported files. Never silently substitute an unsigned upload for a signed version.
- Have the model reference server-issued source IDs. Validate quotations and map IDs to exact versions and pages in the viewer. Recheck access on opening, replaying and assembling follow-up context. Withhold affected answers and dependent turns when sources become unavailable. Keep chats out of the feed and immutable event log. Decide retention before pilot, support deletion of transcript and metadata, and retry incomplete cleanup.

## 3. Search across the estate

1. Once enabled, configure `cloudflare.ai_search_namespaces` and use `openSearchInstance` from `void/ai-search` in a server adapter. Keep similarity caching off. Scope each index to one estate. Follow Graffiti’s Void adapter allowlist in `vite.config.ts`.
2. Queue indexing from file changes. Upload verified page text under deterministic file/version/page IDs. Track extraction coverage, retries and index state. Backfill eligible files in bounded batches. Exclude locked bids from all extraction and indexing until the existing tender closure check permits access. Handle replacements, trash, restoration and eventual deletion with idempotent jobs and reconciliation.
3. Treat hits as candidates. Recheck estate, current eligible version, trash state, tender closure and viewer permissions in Graffiti before sending any passage to the model. Fetch authoritative text by ID. Index updates can lag. Keep direct reads available immediately and tell users when search coverage is incomplete.
4. Add `findIssues`, `readIssue` and `getVendorHistory` through existing services. Then consider equipment, tenders and signature status. Compute totals and exhaustive lists with database queries. Distinguish quotations from payments. Never infer a complete estate history from a few search results.

## 4. Evaluate and roll out

Follow the [evaluation plan](0035_estate-assistant-evals.md) for fixtures, grading and release criteria.

- Test Gemma 4 26B first against a second tool-capable model on the same representative questions. Score correct tool choice, factual answers, supported citations, abstention, latency and total token usage across every step. Start with eight model steps per turn, bounded tool output and per-estate usage limits. Record counts and timings without prompts or document bodies.
- Use PGlite and fake providers for permission, stale index, prompt injection, missing text, tool failure and deletion tests. Include another user guessing a thread ID, another estate, a membership revoked mid-chat and a bid before and after closing. Browser-test the viewer links and mobile chat. Run a CI-mode Playwright flow through authentication, reload and follow-up. Void’s local hybrid search is keyword-only, so evaluate semantic recall separately on approved infrastructure.
- Require passing isolation tests, no fabricated citations in the evaluation set, demonstrable deletion and measured cost per completed answer before a small opt-in pilot. Run repository checks and tests. Keep a switch to stop new turns and indexing independently, leaving file access and cleanup working. Recheck schema compatibility before rollback.
- Defer scheduled briefings, shared chats and write tools. A subsequent proposal can let the assistant prepare an editable draft and require explicit user confirmation through the existing mutation with fresh permission checks.
