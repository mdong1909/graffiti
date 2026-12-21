---
date: 2026-12-21
title: Replace tRPC with fate (P3-T, fate edition)
---

## Owner decisions (2026-12-21), overriding the rest of this plan

The goal of this pass is a working app on Void and fate. Access and live updates come in a later, separate plan.

1. **No access layer.** Don't port gravity's `Policy.resource` core or `topicGuard`, and don't build policy files, role matrices or policy unit tests. Each fate type, root and mutation calls the same `packages/lib` functions the tRPC procedure calls today. Copy any inline check from the tRPC procedure file into the fate resolver or mutation as it is, with no redesign, so no caller gains access they don't have today. §3's table stays as the checklist for that, not as a design.
2. **No live updates.** Leave out `routes/fate-live.ts`, `live` on resources, `publishChange`, `setLivePublisher` and the live E2E spec. Screens load and save through fate and refresh as they do today. The polls (quota banner, signing complete page) stay.
3. **Don't copy gravity code verbatim.** Use gravity and its `fate` skill as the reference for shape and conventions, and write graffiti's own.
4. **Recommendations accepted:** signing and the other token flows stay routes (Q4); `Recipient.id` stays (Q5); IndexedDB persistence off (Q6); page-number tables via page records (Q7); search stays a route (Q8); remove React Query in T1 (Q9); deleting tRPC is the done gate (Q10).
5. `Field.id` is merged (#45), so T6 and T7 no longer wait for it.

## Goal

Replace graffiti's tRPC layer (`packages/trpc`, mounted at `apps/graffiti/routes/api/trpc/[...path].ts`) with [fate](https://fate.technology), the data client gravity uses: one typed graph at `/fate`, live updates at `/fate-live`, read by React components through views.

The owner decided this on 2026-12-21: P3-T follows gravity and uses fate, not the plain Void loaders, page actions and typed routes the master plan's P3-T section describes. This plan replaces that section's table. The rest of P3-T stays as written: router by router, after P3-L, each PR with its area's E2E specs passing, and at the end `packages/trpc` is deleted.

This is a plan for the owner to review. No code moves until it's approved.

Business logic stays in `packages/lib/server-only` and `packages/ee`. fate, like tRPC, is only the transport and the client cache. Every authorization check tRPC makes today is ported, with no exceptions (§3).

Marked **Assumption** means inferred, not read in code or docs. Each one is checked in the foundation PR or before the PR that depends on it.

---

## 1. What fate is, and how gravity wires it

fate is a normalized client cache plus a server protocol. The server declares **types** (a data view per record type, its `byIds` loader, and optional **roots**) and **mutations** (a zod input, the type it returns, and `resolve`). The client declares **views** (the fields a component reads) and **requests** (roots and views), reads them with `useRequest` / `useView` / `useListView` / `useLiveView`, and writes with `fate.actions` / `fate.mutations`. A mutation returns the record with the fields the caller selected, so every view that shows that record updates. Nothing invalidates a whole query.

`void-fate` adapts it to Void: `/fate` for requests, `/fate-live` for SSE live updates on `void/live` (Durable Objects), server rendering that calls the fate server directly, and `FatePage` for pages.

Versions (gravity `package.json`): `@nkzw/fate` 3.2.1, `react-fate` 3.2.1, `void-fate` 3.2.1 (which brings in `@nkzw/fate-indexeddb` 3.2.1), on `void` / `@void/react` 1.18.0. `void-fate` 3.2.1 needs `void >= 1.17.0`. graffiti is on 1.18.0, so it fits.

Docs, readable in gravity's install until graffiti has its own: `node_modules/.aube/@nkzw+fate@3.2.1_*/node_modules/@nkzw/fate/docs/`, especially `integrations/void.md`, `integrations/server.md`, `guide/actions.md` and `guide/live-views.md`. Gravity's rules are in `.claude/skills/fate/SKILL.md` and `apps/gravity/AGENTS.md` ("Data goes through fate").

### Gravity files to copy from (read only)

| Piece | Gravity file | What it does |
| ----- | ------------ | ------------ |
| RPC route | `apps/gravity/routes/fate.ts` | `defineVoidFateRoute(fateServer, fateLive, { stream })`. Gravity's `POST` wraps it for bell pushes (`VOID-WORKAROUND(fate-after-mutation)`); graffiti doesn't need that wrap |
| Live route | `apps/gravity/routes/fate-live.ts` | `defineVoidFateLiveRoute(fateStream)` |
| Server | `apps/gravity/src/server/fate/server.ts` | `createFateServer({ context, onError, live, maxBodyBytes, mutations, queries, roots, sources })` |
| Live bus | `apps/gravity/src/server/fate/bus.ts` | `createVoidFateLive()`, exporting `fateLive` and `live` |
| Live stream | `apps/gravity/src/server/fate/live.ts` | `defineLiveStream({ id: 'fate', onSubscribe: PolicyFate.topicGuard(...) })`. Only routes import it |
| Request context | `apps/gravity/src/server/fate/context.ts` | Per-request user plus memoized, access-gated loaders (`ctx.load`) |
| Type helper | `apps/gravity/src/server/fate/define.ts`, `packages/server/src/fate/server.ts` | `defineFateType({ view, byIds, root })`, `fateTypeServer(types)` → `registry`, `roots`, `queries`, `sources`, `resolveRecord`; `recordQuery`, `byIdQuery`, `fateRefusals`, `requireFateContext` |
| Type registry | `apps/gravity/src/server/fate/types.ts` | `import.meta.glob` over every tool's `fate.server.ts`, so a new type touches no shared file |
| Mutation guards | `apps/gravity/src/server/fate/guards.ts`, `packages/server/src/policy/fate.ts` | `viewerMutation` (the signed-in person's own records), `guarded(resource).mutation(action, …)` (loads and checks the record before `write`/`resolve`) |
| Policy | `apps/gravity/src/server/fate/policy.ts`, `checker.ts`, `packages/shared/src/policy/core.ts`, `docs/packages/policy.md` | `Policy.resource({ actions, roles, load, rules, appRoles, live })`, one `policy.request(identity)` per request, used by sources, mutations and live topics |
| Page loader | `apps/gravity/src/server/page-reads.ts`, `packages/server/src/fate/loader.ts` | `fateLoader(pageRequests)` / `loadFatePage` around `prefetchPage` from `void-fate/server` |
| Page wrapper | `apps/gravity/src/client/fate/FatePage.tsx` | Wraps `FatePage` from `void-fate/react` |
| Error logging | `packages/server/src/fate/observe.ts` | `logFateFailure` as the server's `onError`. The browser sees only "Internal server error." |
| One tool end to end | `apps/gravity/src/tools/emoji/` | `fate.server.ts` (types, data views, resolvers, roots), `views.ts` (client views and `definePageRequests`), `mutations.server.ts` (guarded mutations, `fateRefusals(EmojiError)`), `live.server.ts` (`emojiChanged`: which topics and fields to publish), with tests beside them |

### What gravity has that graffiti won't copy

| Gravity | Why not here |
| ------- | ------------ |
| `PolicyD1.writes` and `change.commit(statements, event, live)` (`packages/server/src/policy/{d1,writes}.ts`) | D1-specific: it batches statements and records a gravity event in one D1 batch. graffiti is on Postgres with interactive transactions, and its audit trail is `DocumentAuditLog` / `UserSecurityAuditLog`, which `packages/lib` already writes. graffiti keeps gravity's rule ("the write publishes, not the mutation") through a smaller hook (§5) |
| Durable mutations, idempotency, IndexedDB persistence | Gravity sends every write now (`durableMutations={[]}`). graffiti does the same and also leaves persistence off (open question Q6) |
| Demo mode, fbtee, server timing, Access identity, undeclared-reads warning | Gravity-specific |

---

## 2. Target architecture

### Where things live

Packages never import `void/*`. fate's server pieces import `void/auth`, `void/live` and `void-fate/server`, so **all fate code lives in the app**. `packages/lib` stays transport-agnostic, as it is under tRPC.

```text
apps/graffiti/
  routes/
    fate.ts                      # defineVoidFateRoute, wrapped in rateLimitMiddleware(apiFateRateLimit)
    fate-live.ts                 # defineVoidFateLiveRoute(fateStream)
  src/server/fate/
    server.ts                    # createFateServer; exports fateServer, fateLive, live, Root, record types for codegen
    bus.ts                       # createVoidFateLive()
    live.ts                      # defineLiveStream({ id: 'fate', onSubscribe: topicGuard }); imported only by routes (and the publisher, below)
    context.ts                   # createFateContext({ request }): session, viewer, disabled check, request metadata, logger, memoized loaders
    define.ts                    # fateType(), the app's wrapper over defineFateType
    types.ts                     # import.meta.glob('./*/types.ts') → fateTypeServer(...)
    mutations.ts                 # import.meta.glob('./*/mutations.ts') → merged map
    errors.ts                    # AppError → FateRequestError (fateRefusals for graffiti)
    guards.ts                    # viewerMutation, guarded(resource).mutation, adminMutation
    publisher.ts                 # createVoidFatePublisher(fateStream) for jobs and token routes (§5)
    policy/                      # one file per resource, plus index.ts listing them (§3)
    page-reads.ts                # fateLoader, loadFatePage (copied shape from gravity)
    <area>/                      # viewer/ team/ organisation/ envelope/ webhook/ folder/ admin/
      types.ts                   #   data views, fateType(...), roots (gravity's fate.server.ts)
      mutations.ts               #   mutations for the area (gravity's mutations.server.ts)
      live.ts                    #   <thing>Changed(): topics and fields to publish (gravity's live.server.ts)
      *.test.ts                  #   beside the code
  src/client/fate/
    FatePage.tsx                 # app wrapper over void-fate/react's FatePage
    use-fate-action.ts           # run / pending / error, as gravity's @gravity/client/fate/useFateAction
  src/client/<area>/views.ts     # client views and definePageRequests per area; shared views beside their components
  .fate/client.generated.ts      # written by `fate generate` (on install and in typegen)
packages/lib/
  server-only/<area>/…           # unchanged business logic; inline checks moved out of tRPC files land here (§3)
  server-only/live/publish.ts    # setLivePublisher / publishChange: the injected live hook for lib code that writes outside fate (§5)
  types/<area>/…                 # zod schemas that lib imports today from @graffiti/trpc/server/*.types.ts
```

`setup.ts` gets one more setter, `setLivePublisher(...)`, in the same pattern as `setStorageProvider` and `setEmailSender`.

The editor provider and its hooks (`packages/lib/client-only/providers/envelope-editor-provider.tsx`, `hooks/use-editor-*.ts`, `hooks/use-envelope-autosave.ts`) are only used by the app. They move to `apps/graffiti/src/components/general/envelope-editor/` in the editor PR so they can import the generated fate client. The same goes for `packages/lib/client-only/hooks/use-copy-share-link.ts` and `packages/ui/components/document/document-share-button.tsx`, the one tRPC caller in `packages/ui`.

`vite.config.ts` gets `fate({ module: './src/server/fate/server.ts', transport: 'void' })` from `react-fate/vite`. The layout mounts `VoidFateClient` with `userId` from `useShared()`, `durableMutations={[]}`, and no `persistence`. Void finds the Durable Objects `void/live` needs by scanning `src/`, so `void.config.ts` doesn't change. **Assumption:** the scanner finds `src/server/fate/live.ts` with no `inference.scanDirs` entry, as gravity's does.

### Server conventions (from gravity, adapted)

- **Types read through `packages/lib`, never through fate's Drizzle adapter.** `createDrizzleSourceAdapter` would generate SQL straight from `db/schema.ts` and skip `getEnvelopeWhere` and the team and organisation conditions. Every `byIds` calls a lib function that applies the same access condition the tRPC procedure did. This matches gravity, whose types load through their own storage functions.
- **IDs:** fate accepts `string | number` raw IDs (`toEntityId(type, rawId)`), so integer user, team and recipient ids work. Envelopes, organisations, folders and webhooks are text. `Field.id` becomes text in its own PR, and the editor PR waits for it (§7).
- **Dates are ISO strings** in records, as in gravity (`at: string`). **Assumption:** fate's native transport is plain JSON. `superjson` is a dependency of `@nkzw/fate` but isn't referenced in its built `lib/`. Unlike tRPC, `Date` doesn't survive the trip.
- **Team scope is explicit.** tRPC reads the team from the `x-team-id` header into `ctx.teamId`. fate inputs and root args carry `teamId` explicitly, and the lib functions keep checking that the viewer belongs to that team, as they do now. Nothing reads `x-team-id`.
- **Pagination.** fate lists are cursor connections (`hasNext`, `nextCursor`). graffiti's tables page by number and show totals (`page`, `perPage`, `totalPages`). To leave the UI alone, a paged table is a record of its own: `DocumentsPage`, with id `<teamId>:<filters hash>:<page>`, fields `rows: list(EnvelopeRow)` and `count`, read through a root with args. Moving any table to "load more" is a separate UI change (open question Q7).
- **Request limits.** `maxBodyBytes` is 1 MB: every upload goes through a route (§4), so only the editor's set-fields and set-contents payloads are large. Add `complexity: { breadth: 300, complexity: 20_000, depth: 20 }` as in `void.md`.
- **Fields don't throw** unless the record itself can't be read (gravity's `no-throwing-fields` rule). A resolver that can't load something answers `null`.

### Resource map

Roots are what a page asks for. Everything else hangs off them, so the live topic is the page's record (gravity: "subscribe at the page's record, not per row").

| fate type | Id | Backed by (lib) | Reached from | Replaces |
| --------- | -- | --------------- | ------------ | -------- |
| `Viewer` | user id (int) | `user/get-user-by-id`, `user/get-user-auth-methods`, security audit logs | root `viewer` | `profile.*`, `auth.getAuthMethods` |
| `Organisation` | text | `organisation-access`, `getOrganisationSession`, settings, claims, quota flags, analytics resolvers, authentication portal | root `organisation({ url })`, `Viewer.organisations` | `organisation.get/getMany/getQuotaFlags/analytics.*/internal.*`, `enterprise.organisation.authenticationPortal.*` |
| `OrganisationMember`, `OrganisationMemberInvite`, `OrganisationGroup` | text | `organisation/*` | `Organisation.members/invites/groups` (paged records where the UI pages) | `organisation.member.*`, `organisation.group.*` |
| `Team` | team id (int) | `team/get-team`, `team-access`, `get-member-roles`, team settings, team email, analytics | root `team({ url })`, `Organisation.teams` | `team.get/find/update/delete/settings.*/email.*/analytics.*` |
| `TeamMember`, `TeamGroup` | `<teamId>:<memberId>` (**Assumption:** team members have no row of their own; they're organisation members reached through groups), text | `team/find-team-members`, `team/get-team-members`, groups | `Team.members/groups` | `team.member.*`, `team.group.*` |
| `Webhook`, `WebhookCall` | text | `webhooks/*`, `webhooks/team-access` | `Team.webhooks`, `Webhook.calls` | `webhook.*` (not external 2FA) |
| `External2faEndpoint` | team id | `external-2fa/external-2fa`, `assertTeamManager` | `Team.external2faEndpoint` | `webhook.*External2faEndpoint` |
| `Folder` | text | `folder/*` | `Team.folders` | `folder.findFoldersInternal` |
| `Envelope` | text | `getEnvelopeById`, `getMultipleEnvelopeWhere`, `document/get-document-with-details-by-id`, document meta | root `envelope({ id, teamId })`, `DocumentsPage.rows`, `Viewer.inbox` | `envelope.get`, `document.get/update`, lifecycle mutations |
| `Recipient` | int | recipient lib | `Envelope.recipients` | read side of `envelope.recipient.*` |
| `EnvelopeItem`, `EnvelopeAttachment`, `DocumentAuditLog` | text | `envelope-item/*`, `envelope-attachment/*`, `document/find-document-audit-logs` | `Envelope.items/attachments/auditLogs` | `envelope.item.*`, `envelope.attachment.*`, `document.auditLog.find` |
| `Field`, `EnvelopeContent` | text (after the Field.id PR), text | `field/*`, `envelope-content/*` | `Envelope.fields/contents` (editor view) | `envelope.field.set/getSignatures`, `envelope.content.set` |
| `DocumentsPage`, `InboxPage` | composite | `document/find-documents`, `document/get-stats`, the inbox query (moved to lib) | roots with filter args | `document.findDocumentsInternal/find/search`, `document.inbox.*` |
| `RecipientSuggestions` | `<teamId>:<query>` | `recipient/get-recipient-suggestions` | `Team.recipientSuggestions(args)` | `recipient.suggestions.find` |
| `Admin` (singleton) | `admin` | admin lib functions | root `admin` (admins only) | the lists and search in `admin.*` |
| `AdminUser`, `AdminOrganisation`, `AdminTeam`, `AdminDocument`, `SubscriptionClaim`, `AdminRule`, `AdminRuleMatch`, `AdminTag`, `SiteSetting`, `OrganisationStat` | their row ids | `admin/*`, `user/*`, `ee` rules and tags | `Admin.*` | the rest of `admin.*` |

Admin types are separate names over the same rows (`AdminUser`, not `Viewer`), so no type has a field that's allowed for one viewer and not another. This keeps the policy to one decision per type.

Templates: the `EnvelopeType.TEMPLATE` enum exists, but no page under `pages/` serves templates, and `envelope.field.set` refuses them. `Envelope` covers documents. A template view comes back only if templates come back.

---

## 3. Permissions

### The model

A policy file per resource in `apps/graffiti/src/server/fate/policy/` declares its actions and roles in gravity's `Policy.resource` shape. Each resource's `load` and `rules` **call the existing lib checks**. They never re-implement them. `getEnvelopeWhere` is marked "needs at minimum two reviewers to approve any changes", and that SQL stays the single source of truth.

One policy request per fate request (built in `context.ts`) answers four kinds of check, as in gravity:

1. **Reads:** each type's `byIds` returns only the ids the viewer may see. A missing record and a forbidden one both come back as not found.
2. **Mutations:** `guarded(resource).mutation(action, …)` loads the record and checks the action before `resolve`. `viewerMutation` serves the viewer's own records. `adminMutation` requires the app's `admin` role.
3. **Live topics:** `topicGuard` allows an entity topic to whoever may `view` that record, and a list on a record (`Team.webhooks`, `Envelope.recipients`) to whoever may view the record. It refuses root lists and global broadcasts. This follows gravity's `PolicyFate.topicGuard` and fate's `live.authorize` rules.
4. **Fields:** a field that only some viewers may read (a member's email on an admin page) uses the resolver's `authorize`, as gravity's `canEdit` / `canModerate` resolvers do.

Every fate request also gets, in `context.ts`, the checks tRPC's middleware made: a session or no viewer, **refuse a disabled (banned) user** (`assertUserNotDisabled`, from `authenticatedMiddleware` in `packages/trpc/server/trpc.ts`), and build `ApiRequestMetadata` (`auditUser`, `requestMetadata` from `getRequestInfo()`), which the lib writes need for audit logs.

**Recommendation:** port gravity's policy core (`packages/shared/src/policy/core.ts`, 852 lines, no Void or D1 imports) into `packages/lib/server-only/policy/` (it imports nothing from `void/*`), and port `PolicyFate.topicGuard` plus a reduced `PolicyFate.mutations` (no `writes`, no event commit) into `apps/graffiti/src/server/fate/`. The fallback, if the port is too heavy, is hand-written `canView(ctx, ids)` / `require(ctx, action, id)` functions per resource with the same four uses. Open question Q2.

### Where each check lives today

The tRPC procedure kinds are defined in `packages/trpc/server/trpc.ts`. There are 171 procedures. Each kind has a fate equivalent:

| tRPC kind | Procedures | What it checks | fate |
| --------- | ---------- | -------------- | ---- |
| `authenticatedProcedure` | 110 | a session, and `assertUserNotDisabled(ctx.user)` | `context.ts` refuses a disabled user. `viewerMutation` / `guarded` refuse signed-out callers with `UNAUTHORIZED` |
| `adminProcedure` | 47 | a session, not disabled, `isAdmin(user)` (`packages/lib/utils/is-admin.ts`) | the `admin` app role. Every `Admin*` root, resolver and mutation checks it. Admin types are reachable only through the `admin` root |
| `maybeAuthenticatedProcedure` | 5 | a banned user is treated as signed out. Token flows check the input token | token flows become routes (§4). `envelope.attachment.find` with a user stays in fate |
| `procedure` (public) | 9 | nothing beyond the token in the input | routes (§4) |

The resource checks they rely on, all in `packages/lib` unless the path says otherwise:

| Check | Where | Used by (tRPC) | fate resource that calls it |
| ----- | ----- | -------------- | --------------------------- |
| Envelope access: owner, or team member whose role may see its `visibility` (`TEAM_DOCUMENT_VISIBILITY_MAP`), or sent from the team's email | `server-only/envelope/get-envelope-by-id.ts` (`getEnvelopeWhere`, `getEnvelopeById`), `get-envelopes-by-ids.ts` (`getMultipleEnvelopeWhere`), `get-editor-envelope-by-id.ts`; membership through `team/get-team.ts` (`getTeamById`) | `envelope.get/editor.get/update/delete/cancel/duplicate/distribute/redistribute/bulk.*/item.*/attachment.*/field.*/content.*/recipient.set`, `document.get/update/delete/auditLog.*/downloadCertificate` | `Envelope` (`view`, `edit`, `send`, `delete`); its child types inherit through the parent |
| Envelope state guards (mutable, status, deleted) | `envelope/assert-envelope-mutable.ts` and inside each lib write | item replace, set-*, distribute | stay inside the lib calls |
| Team role permissions | `utils/teams.ts` (`canExecuteTeamAction`, `isTeamRoleWithinUserHierarchy`), `constants/teams.ts` (`TEAM_MEMBER_ROLE_PERMISSIONS_MAP`, hierarchy), `server-only/team/get-member-roles.ts` (`getMemberRoles`), `team/team-access.ts` (`buildTeamAccessCondition`, `buildUserInOrganisationGroupCondition`, `isOrganisationMemberInTeam`) | every `team.*` procedure | `Team` (`view`, `manage`, `manageMembers`, `delete`), `TeamMember`, `TeamGroup` |
| Team settings access (app side) | `apps/graffiti/src/server/team-settings-access.ts` (`resolveTeamSettingsAccess`) | team settings loaders | `Team.manageSettings` rule |
| Team manager for external 2FA | `team/assert-team-manager.ts` | `webhook.*External2faEndpoint` | `External2faEndpoint` (`manage`) |
| Webhook team access | `webhooks/team-access.ts` (`findTeamWithAccess`, `buildWebhookTeamAccessCondition`) | `webhook.calls.*` and the inline handlers in `webhook-router/router.ts` | `Webhook`, `WebhookCall` |
| Organisation role permissions | `organisation/organisation-access.ts` (`buildOrganisationAccessCondition`), `utils/organisations.ts` (`canExecuteOrganisationAction`, `isOrganisationRoleWithinUserHierarchy`, `getHighestOrganisationRoleInGroup`), `team/get-member-roles.ts` (`getMemberOrganisationRole`) | every `organisation.*` procedure, `enterprise.organisation.*`, `team.settings.update` | `Organisation` (`view`, `manage`, `manageMembers`, `manageBilling`, `delete`), `OrganisationMember`, `OrganisationGroup`, `OrganisationMemberInvite` |
| Organisation access (app side) | `apps/graffiti/src/server/organisation-access.ts` (`resolveOrganisationAccess`, `requireOrganisation`) | org settings loaders | same `Organisation` rules |
| Admin rules engine on create and update | `ee/server-only/admin-rules/admin-rule-engine` | `organisation.create/update`, `admin.organisation.create` | stays inside the mutation's write |
| Plan limits | `ee/server-only/limits/server` | `envelope.create` | inside the create route (§4) |
| Admin | `utils/is-admin.ts` | all `admin.*` | `admin` app role |
| Recipient token, access auth, expiry, assistant scope, sender disabled | `recipients.token` lookups; `document/is-recipient-authorized.ts`, `document/validate-field-auth.ts`, `utils/recipients.ts` (`assertRecipientNotExpired`), `utils/recipient-conditions.ts` (`getRecipientFieldsCondition`), `user/assert-user-not-disabled.ts` (`assertSenderNotDisabled`) | `envelope.field.sign`, `recipient.completeDocumentWithToken/rejectDocumentWithToken`, `envelope.signingStatus`, `envelope.item.getManyByToken`, `envelope.attachment.find` (token), `document.accessAuth.*`, `document.share`, `enterprise.csc.signEnvelope`, `envelope.recipient.report` | **routes**, which call the same lib functions (§4) |
| Rate limits | route-wide `apiTrpcRateLimit`; per procedure: `access-auth-request-2fa-email.ts`, `upload-envelope-content-image.ts`, `report-recipient.ts`, `test-external-2fa-endpoint.ts` (all through `rate-limit/rate-limit-middleware`) | as listed | `routes/fate.ts` wraps the route in `rateLimitMiddleware(apiFateRateLimit)`; each per-procedure limit moves with its procedure, into the mutation or the route |

**Checks written inline in tRPC files.** These must move into `packages/lib/server-only/<area>/` with the same conditions **before** their procedure file is deleted, and each gets an E2E adversarial case:

| File | Inline check |
| ---- | ------------ |
| `organisation-router/get-organisations.ts` | membership subquery on `organisationMembers.userId` |
| `organisation-router/get-organisation-member-invites.ts` | invites where `email = viewer.email` |
| `organisation-router/decline-organisation-member-invite.ts` | invite by token |
| `organisation-router/delete-organisation-member.ts` | passes `userId` to the lib; check that the lib enforces the role (**Assumption**: it does, via `buildOrganisationAccessCondition`) |
| `document-router/find-inbox.ts`, `get-inbox-count.ts` | recipient `email = viewer.email`, excluding `CC` |
| `envelope-router/signing-status-envelope.ts`, `get-envelope-items-by-token.ts` | envelope reached through `recipients.token`; documents only |
| `team-router/complete-team-email-verification.ts` | token, expiry, already completed, email taken |
| `team-router/router.ts` (`email.*`) | inline team-email handlers |
| `webhook-router/router.ts` | inline get, create, edit, delete and test handlers |
| `profile-router/router.ts` | viewer-only handlers |
| `recipient-router/router.ts` | complete and reject with token |
| `admin-router/*` files with no lib import (`find-users`, `get-admin-organisation`, `delete-organisation-member`, claims, rules, tags, …) | only the `adminProcedure` gate. The `admin` role check must cover each one |

**Done for permissions** means: every procedure in `packages/trpc/server/**` maps to a fate mutation, root or route in its PR's description, each naming the check it calls, and every adversarial E2E spec that exists today passes against `/fate` (§8).

---

## 4. What stays a route, and why

fate carries records. A call that returns bytes, takes multipart, has no signed-in viewer, or returns something that isn't a record is a route. That matches gravity's list ("binary responses, streaming search, multipart uploads, and a CLI API").

| Stays or becomes a route | Path | Why |
| ------------------------ | ---- | --- |
| File downloads (PDFs, images) | `routes/api/files/**` (already routes) | binary |
| PDF uploads: create envelope, add items, replace an item's PDF | `routes/api/files/upload.ts` and new `routes/api/envelope/{create,items,replace-pdf}.ts` (today tRPC with `zod-form-data`: `create-envelope.types.ts`, `create-envelope-items.types.ts`, `replace-envelope-item-pdf.types.ts`) | multipart. Each route checks the envelope through the same lib function and then publishes `envelopeChanged` |
| Content images, branding logos | `routes/api/envelope/content-image.ts`, `routes/api/branding/logo/{team,organisation}/upload.ts` (today `upload-envelope-content-image`, `update-{team,organisation}-branding-logo`) | multipart |
| Audit log PDF and certificate PDF downloads | `routes/api/files/envelope/[envelopeId]/{audit-log,certificate}.pdf.ts`, plus the admin variant (today mutations returning base64 in `download-document-audit-logs.ts`, `download-document-certificate.ts`, `admin-router/download-document-audit-logs.ts`) | binary; the response becomes a real file download |
| Recipient signing with a token | `routes/api/sign/[token]/{field,complete,reject,status,items,attachments,access-auth-email,access-auth-external-code,report,share,csc}.ts` | no account. fate's live stream ties connections to a signed-in user, and its context assumes one. Anonymous control (`allowAnonymousControl`) exists but opens the stream to everyone. Token flows keep their own token checks in one place (open question Q4) |
| Invite accept and decline, team email verification | `routes/api/invite/[token]/{accept,decline}.ts`, `routes/api/team-email/verify.ts`, or page actions on those pages | token flows, often signed out |
| Passkey step-up options | `routes/api/auth/passkey-step-up.ts` (today `auth.passkey.createAuthenticationOptions`) | returns WebAuthn options, not a record; part of an auth ceremony |
| Webhook test call | stays a fate mutation that returns the new `WebhookCall` | it creates a record, so it fits |
| Better Auth, AI, CSC OAuth, health, avatar, theme, preferred team, limits | `routes/api/auth/*`, `routes/api/ai/*`, `routes/api/csc/[...path].ts`, the rest of `routes/api` | already routes; unchanged |
| Admin global search, command menu search | `routes/api/admin/search.ts`, `routes/api/search.ts`, or a fate root with args (open question Q8) | search as you type returns mixed, ranked results; gravity serves streaming search as a route |

Every new cookie-authenticated route that changes state goes under a prefix in `GUARDED_PREFIXES` (`apps/graffiti/src/server/same-site.ts`). The foundation PR adds `/fate` and `/fate-live` and removes `/api/trpc` only in the deletion PR.

---

## 5. Live updates

### How changes publish

- **Inside a fate mutation:** a resource declares `live` (gravity: `Policy.resource({ …, live: emojiChanged })`). The guard calls it after `write` succeeds, so a mutation never calls `live.update` itself. A new or removed row also publishes the record that owns its list, with the list's field (`Team.webhooks`, `Envelope.recipients`).
- **Outside fate** (signing routes, upload routes, the seal job and the other jobs on the `run-job` Workflow, crons that expire recipients): lib code calls `publishChange({ type, id, changed })` from `packages/lib/server-only/live/publish.ts`. `setup.ts` injects it with `setLivePublisher`. Routes publish through `fateLive.withContext({ env, stream: fateStream }, …)`, as gravity's `routes/api/apps/changed.ts` does. Workflows and crons use `createVoidFatePublisher(fateStream.withEnv(env))` (`void.md`, "Publishing outside a fate route"). It's a no-op in unit tests.
- **Assumption, check first in the foundation PR:** publishing from a Workflow step through `createVoidFatePublisher` works on the Void platform. Gravity publishes only from routes. Also check that importing `live.ts` from `setup.ts` doesn't break the rule that the stream is defined once. If it does, the publisher gets the stream passed in from the workflow entry.

### Which screens benefit

| Screen | What changes while it's open | Topic | Priority |
| ------ | ---------------------------- | ----- | -------- |
| Document page `/t/[teamUrl]/documents/[id]` | recipients open, sign or reject; the seal job completes; reminders and expiry | `Envelope:<id>` (`status`, `recipients`, `auditLogs`, `items` once sealed) | high: it's what senders watch |
| Documents list `/t/[teamUrl]/documents` | status column, teammates' new and deleted documents | `Team:<id>` list field `documents`; rows are `Envelope` entities | high |
| Inbox (`Viewer.inbox`, inbox count in the header) | a document sent to the viewer's email | `Viewer:<userId>`. The send path looks up an account by recipient email and publishes only if one exists | medium |
| Envelope editor | another tab or teammate sends, cancels or deletes the envelope | `Envelope:<id>`, field `status` only. The editor ignores field and recipient changes (§6) | medium |
| Organisation quota banner (polls every 60 s in `organisation-quota-banner.tsx`) | quota flags | `Organisation:<id>` field `quotaFlags` | low; drop the poll |
| Members, groups, invites, webhooks, settings | other admins' edits | the owning `Team` / `Organisation` | low, but free once declared |
| Recipient "complete" page (polls `signingStatus` every 3 s in `pages/(recipient)/sign/[token]/complete.tsx`) | seal status | none: no account (§4). Keeps polling the token route | not in this plan |
| Admin pages | — | none | no |

### Does graffiti's Void setup support it?

- `void/live` is on Durable Objects, which Void infers from `src/` (`node_modules/void/docs/guide/live.md`). The self-hosted platform supports Durable Objects (`guide/self-hosted-platform.md`), and gravity runs fate live on a Void platform. Nothing in `void.config.ts` changes. **Assumption:** the owner's platform plan on `api.mdong.fyi` doesn't restrict Durable Objects. Plans in `guide/platform/administration/plans.md` list no Durable Object limit.
- Cost (`live.md`, "Limits"): each open tab holds a connection Durable Object while its stream is open, and a hidden tab lets go after 60 s. Each publish costs 1 request, plus 1 per extra part, plus 1 per receiving connection. A topic holds 16,384 subscriptions and Void shards it past 256 on its own. At graffiti's scale that's negligible, but a bulk operation (`envelope.bulk.*` on 100 envelopes) publishes once to `Team:<id>` instead of once per envelope.

---

## 6. The envelope editor

### What it really depends on today

The editor does **not** rely on React Query's cache or optimistic updates. It keeps its own state:

- an external store of the whole envelope (`useSyncExternalStore` in `packages/lib/client-only/providers/envelope-editor-provider.tsx`),
- react-hook-form forms per area (`hooks/use-editor-fields.ts`, `use-editor-recipients.ts`, `use-editor-contents.ts`),
- one serial, debounced save queue per area (`hooks/use-envelope-autosave.ts`: recipients 1 s, fields 2 s, plus contents, the envelope and items; the latest edit wins and nothing is dropped),
- reconciliation from `formId` to the server id (`recipientIdByFormIdRef`, `editorFields.setFieldId`, `editorContents.setContentPersistedIds`) for rows the server just created.

React Query shows up only as `trpc.*.useMutation()` used as a fetch wrapper (with `DO_NOT_INVALIDATE_QUERY_ON_MUTATION`, to opt out of the app-wide "every mutation invalidates every query" override in `packages/trpc/react/index.tsx`) and as `trpc.envelope.editor.get.useQuery` for its reload.

### With fate

- **Keep the store, the forms and the save queue.** Gravity's skill allows it: "A form being edited … [is] right to copy." The editor is a form being edited. Moving it onto fate's cache as its working state would mean `optimistic` patches per keystroke and per drag, and conflicts with live updates. It gains nothing.
- **Change the transport.** Each queue's save calls `fate.mutations.envelope.setFields({ input, view: EditorFieldsView })` (and the same for recipients, contents, envelope settings and items), with no `optimistic`. The local store already shows the change. The result is the `Envelope` with its `fields` / `recipients` / `contents`, which updates fate's cache. The document page and the list then see the saved state without the global invalidation.
- **Initial load:** the edit page's loader prefetches `EditorEnvelopeView` through `fateLoader`, and the provider seeds its store from `useView`. Reload uses `fate.request(…, { mode: 'network-only' })`.
- **IDs.** Once `Field.id` is a random text id, the browser makes a new field's id when the field is placed (gravity: "the browser makes the new record's ID … and sends the same one again"). That deletes the field `formId → id` reconciliation. Recipients keep integer ids, so `recipient.set` still needs the server to say which `clientId` got which id. fate mutations return a record, so that echo becomes an `EnvelopeRecipientsSave` record (id: a client-made save id, fields `recipients: list(Recipient)` and `assigned: Array<{ clientId, id }>`), or Recipient ids become client-made too (open question Q5).
- **Live:** the editor subscribes to `Envelope.status` only. When it changes to anything other than draft, the editor flushes and locks with "This document was sent from somewhere else." It never merges remote field edits into local state.
- **Uploads** (add item, replace PDF, content image) go through the routes in §4. The route answers with the new ids, and the editor then reloads that part through fate.

### Risks

| Risk | Mitigation |
| ---- | ---------- |
| The editor is ~2,000 lines across the provider and hooks, plus 26 E2E specs in `e2e/envelope-editor-v2/`. Changing its transport and its id handling at once is the riskiest PR in this plan | Do it after `Field.id` lands, in one PR that touches only transport and ids. The 26 specs must pass unchanged, except where they call `/api/trpc` directly (5 files) |
| tRPC surfaced expected and unexpected errors the same way. fate puts expected errors in `result.error` and throws the rest | the save function treats both as a failed save: keep the local state, set `autosaveError`, show the toast, as now |
| Lost "invalidate everything" behavior: pages that silently relied on it show stale data after an editor save | every editor mutation selects what the document page and list show. `Envelope` publishes `status` on send. The E2E specs that go from the editor to the document page catch misses |
| Payload size: set-fields with hundreds of fields, set-contents with text | `maxBodyBytes` of 1 MB. Measure the largest payload in `e2e/envelope-editor-v2/` in the foundation spike and raise it if needed. Images never travel in this payload |
| fate batches reads but "requests containing a mutation skip this optimization" | each queue already sends one mutation at a time, and ordering within an area is kept. Across areas (recipients, then fields) ordering is by request, the same as today with `httpBatchLink` |
| `flushAutosave` before send or navigation | `fate.mutations.*` returns a promise. Unchanged |

---

## 7. Migration order (PRs)

Each PR branches from `main`, runs `vp check`, `vp test` and `pnpm run knip`, passes its E2E specs against `vp dev`, and ports the E2E fixtures that post to `/api/trpc` for its area to the new fate helper (`packages/app-tests/e2e/fixtures/fate.ts`, made in F0). 54 spec files call `/api/trpc` today (`fixtures/api-seeds.ts` among them), so each area PR moves its own.

Effort is in agent-days, implementation plus review fixes. **Assumption:** these estimates come from procedure and call-site counts (admin 44 client files, organisation 29, team 31, envelope 21, document 13, webhook 13, profile 4), not from a trial.

| PR | Scope | Waits for | Runs alongside | E2E specs | Effort |
| -- | ----- | --------- | -------------- | --------- | ------ |
| **F0 Foundation** | Add `@nkzw/fate`, `react-fate`, `void-fate` 3.2.1 (exact). `routes/fate.ts`, `routes/fate-live.ts`, everything in `src/server/fate/` except areas, `src/client/fate/`, `VoidFateClient` in the layout, `fate` Vite plugin, `fate generate` in `typegen`. Policy core and topic guard; `context.ts` with the disabled-user check and request metadata; `errors.ts`; `/fate` and `/fate-live` in `GUARDED_PREFIXES`; `apiFateRateLimit`. Minimal `Viewer`, `Organisation`, `Team` types (id, name, url, viewer's role). **Reference area: team webhooks** end to end (`Team.webhooks`, `Webhook`, `WebhookCall`; `webhook.getTeamWebhooks/getWebhookById/createWebhook/editWebhook/deleteWebhook/testWebhook/calls.*`) with its live publish. `publishChange` and `setLivePublisher`. The E2E `fate` helper. Docs: replace the tRPC rows in `apps/graffiti/AGENTS.md` and root `AGENTS.md` with the fate rules (data through fate; routes only for §4's list; a write is a guarded mutation whose resource publishes; checks call lib), and add a `fate` skill in `.agents/skills/fate/` adapted from gravity's | P3-L done | nothing (it sets the patterns) | `e2e/webhooks/*` (4), `e2e/server/same-site.spec.ts`; new `e2e/server/fate-authorization.spec.ts` (signed out, disabled user, other team's webhook, member without manager role) and `e2e/server/fate-live.spec.ts` (two contexts: a webhook created in one appears in the other; a non-member's subscription to `Team:<id>` is refused) | 4–6 |
| **T1 Viewer and profile** | `profile.*`, `auth.getAuthMethods`; passkey step-up options become a route; `Viewer.securityAuditLogs` paged | F0 | T2–T5 | `e2e/user/*` (7), `e2e/settings/*` (2) | 1–2 |
| **T2 Organisations** | `organisation.*`, `enterprise.organisation.authenticationPortal.*`; invite accept and decline become token routes; org branding logo upload route; quota flags live | F0 | T1, T3–T5 | `e2e/organisations/*` (4, `organisation-permission-hierarchy.spec.ts` is the adversarial net), org parts of `e2e/teams/*` | 3–4 |
| **T3 Teams** | `team.*` incl. `email.*` (verification becomes a token route), groups, members, settings, analytics, team branding logo upload route, external 2FA endpoint (`webhook.*External2faEndpoint`), folders (`folder.findFoldersInternal`), recipient suggestions | F0 | T1, T2, T4, T5 | `e2e/teams/*` (10), `e2e/api/trpc/test-unauthorized-analytics-access.spec.ts`, `e2e/document-auth/access-auth-external-2fa.spec.ts` (endpoint setup part), `e2e/branding-logo-upload.spec.ts` | 3 |
| **T4 Admin** | everything under `admin.*` incl. rules, tags, claims, site setting, audit-log download route, admin search route. Splittable into T4a (users, organisations, teams, claims, stats) and T4b (documents, rules, tags, search, site setting) | F0 | T1–T3, T5 | `e2e/admin/*` (10), `e2e/api/trpc/admin/*` | 3–4 |
| **T5 Documents and envelope lifecycle** | `Envelope`, `Recipient` (read), `EnvelopeItem`, `EnvelopeAttachment`, `DocumentAuditLog`, `DocumentsPage`, `InboxPage`; `document.*` reads, inbox, search, update, delete; `envelope.get/create/update/delete/cancel/duplicate/distribute/redistribute/bulk.*/attachment.*`; upload routes for create and items; certificate and audit-log PDF routes; live on document page, list and inbox. `Envelope.fields` isn't added yet | F0 | T1–T4 | `e2e/documents/*` (8), `e2e/envelopes/*` (21), `e2e/document-flow/*`, `e2e/api/trpc/{find-inbox,inbox-count,search-documents}.spec.ts`, `e2e/command-menu/*`, `e2e/features/*`; new live case in `fate-live.spec.ts`: a sender's document page updates when a recipient signs | 4–5 |
| **Field.id** (separate, in progress) | `Field.id` becomes a random text id | — | everything above | its own | — |
| **T6 Envelope editor** | `Field`, `EnvelopeContent`, editor view, `envelope.editor.get/recipient.set/field.set/field.getSignatures/content.set/item.updateMany/item.delete`; replace-PDF and content-image routes; move the provider and hooks into the app; client-made field ids; status-only live lock | T5 and Field.id | T7 | `e2e/envelope-editor-v2/*` (26), `e2e/auto-placing-fields/*`, `e2e/api/trpc/envelope/*`, `e2e/api/trpc/{set-envelope-contents-*,update-envelope-recipients-ids}.spec.ts`, `e2e/scenarios/form-flattening.spec.ts` | 5–7 |
| **T7 Signing routes** | every recipient-token procedure to `routes/api/sign/[token]/*` (§4), `enterprise.csc.signEnvelope`, `document.share`, `envelope.recipient.report`; each publishes `envelopeChanged` | Field.id (`field.sign` takes a field id); soft-waits for T5's `envelopeChanged` | T6 | `e2e/document-auth/*` (10), `e2e/recipient/*` (4), `e2e/envelopes/*` signing specs, `e2e/api/trpc/set-routes-signed-recipient.spec.ts`, `e2e/signing-branding.spec.ts`, `e2e/pdf-viewer/*` | 3–4 |
| **T8 Delete tRPC** | delete `packages/trpc`, `routes/api/trpc`, `@trpc/server` (app), `@trpc/*` and `superjson` from `packages/trpc`, `@tanstack/react-query` once the last non-tRPC uses are gone (below), `DO_NOT_INVALIDATE_QUERY_ON_MUTATION`, `/api/trpc` from `GUARDED_PREFIXES`, `apiTrpcRateLimit`, the tRPC rows in `ARCHITECTURE.md`; move the remaining `@graffiti/trpc/server/*.types.ts` imports (94 files outside `packages/trpc` today) to `packages/lib/types/` | T1–T7 | — | full suite | 1–2 |

Parallelism: T1–T5 run in parallel after F0. They don't edit shared files, because types, mutations and policies are registered by `import.meta.glob` over `src/server/fate/<area>/` (gravity's `FATE_TYPE_MODULES` pattern) and `.fate/client.generated.ts` is generated. Each PR moves the `*.types.ts` schemas it needs from `packages/trpc` to `packages/lib/types/<area>/`. Only T6 and T7 wait for `Field.id`.

**React Query outside tRPC.** Ten app files use `@tanstack/react-query` directly for Better Auth client calls (sessions, linked accounts, passkeys, password setup, signing auth provider, command menu, admin search). T8 removes React Query only if T1 moves those to fate-backed Viewer fields or to plain `useEffect` / `useActionState` around the auth client. Otherwise it stays as a client-only dependency. Open question Q9.

**Dependencies left behind.** `@nkzw/fate` lists `@trpc/client` as a required peer and `superjson` as a dependency, so both stay in `pnpm-lock.yaml` after T8. **Assumption:** pnpm's default auto-install of peers resolves `@trpc/client` without a direct dependency, as aube does in gravity. "Done" greps the source, not the lockfile.

---

## 8. Testing

graffiti's rules apply (`AGENTS.md`, "Testing"): unit tests beside code (`x.test.ts`), one process, **no database**, no `vi.mock` / `vi.doMock` / `vi.hoisted`, side effects passed in as parameters, expected values inline, every assertion able to fail.

This is where graffiti differs from gravity. Gravity's mutation tests (`apps/gravity/src/tools/emoji/mutations.server.test.ts`) run against a real D1 through `void/db` and migrations. graffiti's unit tests can't touch Postgres, so **mutations and resolvers are tested in E2E**, and unit tests cover what's pure:

| Unit test (Vitest) | File | What it proves |
| ------------------ | ---- | -------------- |
| Policy decisions per resource | `src/server/fate/policy/<resource>.test.ts` | for each role (team ADMIN / MANAGER / MEMBER, org ADMIN / MANAGER / MEMBER, app admin, owner, none) × action, allowed or refused. `load` is passed in as a fake returning records; the matrices are `TEAM_MEMBER_ROLE_PERMISSIONS_MAP` and `TEAM_DOCUMENT_VISIBILITY_MAP` |
| Topic guard | `src/server/fate/policy/topic-guard.test.ts` | entity topic allowed only with `view`; list on a record allowed only with `view` of the owner; root list, global broadcast, signed-out and a different session user refused (gravity's `ctx.user?.id === user.id` check) |
| Context | `src/server/fate/context.test.ts` | a disabled user gets no viewer and mutations refuse; request metadata carries `auditUser` |
| Error mapping | `src/server/fate/errors.test.ts` | each `AppErrorCode` maps to the right fate code and status, the app code reaches the client for `AppError.parse`, unknown errors pass through to `onError` |
| Live functions | `src/server/fate/<area>/live.test.ts` | given a change, the exact topics and `changed` fields, collected through a bus passed in (assert on the collected list, not that it "was called") |
| Inputs | beside each `mutations.ts` | zod rejects malformed input for anything that parses outside data: sizes, ids, enums |
| Moved inline checks | `packages/lib/server-only/<area>/*.test.ts` | only where the check is a pure function; SQL conditions are covered by E2E |

E2E (Playwright, `packages/app-tests/e2e`, `CI=true`):

- Every area PR ports its specs' direct `/api/trpc` calls to `fixtures/fate.ts`, which posts fate's native protocol to `/fate` with the page's cookies. **Assumption:** the wire format is stable enough to call by hand. F0 checks it, and if it isn't, the helper drives the app's own client through `page.evaluate`.
- Adversarial cases per area, the existing ones kept: wrong user, wrong team, wrong org role, member below the needed role, non-admin on admin roots and mutations, disabled user, signed out, malformed input, expired or wrong recipient token (on the signing routes), and refused live subscriptions.
- Live: `e2e/server/fate-live.spec.ts` with two browser contexts per case (F0: webhooks; T5: a sender sees a recipient's signature and the seal; T6: the editor locks when the envelope is sent elsewhere).

---

## 9. Risks and open questions

### Risks

| Risk | Mitigation |
| ---- | ---------- |
| **An authorization check is lost in the move.** 171 procedures, some with inline checks | §3's table is the checklist; each PR lists procedure → fate entry → check; inline checks move to lib first; adversarial E2E per area; the old procedure is deleted in the same PR, never left as a fallback |
| fate adds a data-view layer per type: more code than tRPC's procedure files at first | types and views are shared across pages, so this pays back by T5; gravity's codebase is the model |
| Version drift: fate 3.2.1 pinned with Void 1.18.0 | pin exactly what gravity uses (X2); upgrade together with gravity; tag hacks `VOID-WORKAROUND(<slug>)` or `FATE-WORKAROUND(<slug>)` as gravity does |
| `react-fate/vite` under vite-plus 8.4 (`npm:@voidzero-dev/vite-plus-core`) | gravity runs the same vite-plus 1.10.0; F0's first commit proves `vp dev`, `vp build` and `void prepare` |
| Worker CPU (50 ms default on the platform's standard plan) and Hyperdrive round trips on deep views | `ctx.load` memoization and `byIds` batching; complexity limits; views select only what a page draws; loaders prefetch once |
| Live publishes as Durable Object requests, and their cost | publish to page records, not rows; bulk operations publish once; hidden tabs let go after 60 s |
| Losing tRPC's "invalidate everything after any mutation" | mutations select what other views show, and resources publish; E2E flows across pages catch stale views |
| `AppError.headers` (`Retry-After` on rate limits) can't be set through fate's response | `FateRequestError(..., { status: 429 })` with the wait in the message; routes keep headers |
| Paged tables don't map onto cursor lists | composite page records (§2); UI unchanged |

### Open questions for the owner

| # | Question | Recommendation |
| - | -------- | -------------- |
| Q1 | May gravity code be copied verbatim (policy core, `fate/server.ts` helpers, `loader.ts`, `topicGuard`)? Gravity's `AGENTS.md` describes it as Cloudflare's internal app | If yes, copy with a header naming the source. If not, write graffiti's own from gravity's docs (`docs/packages/policy.md`, the `fate` skill), which adds about 2 days to F0 |
| Q2 | Port gravity's `Policy.resource` core, or hand-write `canView` / `require` per resource? | Port the core shape, with `load` and `rules` calling lib checks (§3) |
| Q3 | Live updates: is the Durable Object cost on the owner's Cloudflare account acceptable, and does the `api.mdong.fyi` plan allow Durable Objects? | Yes to both, at graffiti's scale; confirm on the platform before F0 merges |
| Q4 | Signing pages: keep token flows as routes (this plan), or carry recipients through fate with a token-scoped context and anonymous live control? | Routes. A recipient session in fate is a bigger security surface for one screen's polling |
| Q5 | Make `Recipient.id` client-made text too, like `Field.id`? | Not in this plan. Use the `EnvelopeRecipientsSave` record; revisit after T6 |
| Q6 | Turn on fate's IndexedDB persistence (cached reads on the device, as gravity does)? | Off: documents and signer emails would stay on shared machines |
| Q7 | Keep page-number tables, or move lists to "load more"? | Keep page numbers via page records; UI changes separately |
| Q8 | Search (admin global search, command menu): route or fate root with args? | Route, as gravity serves streaming search |
| Q9 | Remove `@tanstack/react-query` entirely (T1 rewrites the Better Auth client calls), or keep it for those? | Remove it in T1; it's ten small files |
| Q10 | Is tRPC's deletion still a hard "done" gate if one area slips? | Yes, as the master plan says; T8 waits for T1–T7 |

Total effort: about 28–40 agent-days, with F0 and T6 on the critical path. Wall time is shorter with T1–T5 in parallel (**Assumption**, from counts, not a trial).

---

## 10. Done when

- `git grep -nE "@trpc/|@graffiti/trpc|/api/trpc|createTRPC|superjson" -- ':!pnpm-lock.yaml' ':!.agents'` finds nothing, and `packages/trpc` and `routes/api/trpc` are gone.
- Every procedure in today's `packages/trpc/server/**` is accounted for in a merged PR description: its fate type, root, mutation or route, and the lib check it calls.
- Every fate type's `byIds`, every mutation, and every live topic goes through the policy. A unit test covers each resource's role × action matrix and the topic guard.
- Disabled users, signed-out callers, other teams, other organisations, lower roles and non-admins are refused on `/fate` and `/fate-live`, proved by `e2e/server/fate-authorization.spec.ts` and the area specs.
- The document page, documents list and inbox update live when a recipient signs and when the seal job finishes (`e2e/server/fate-live.spec.ts`).
- The envelope editor saves through fate mutations with its autosave queue intact, and all of `e2e/envelope-editor-v2/` passes.
- Recipient signing, uploads, downloads, invites and team email verification run on routes that check their own token or session, under `GUARDED_PREFIXES` where cookie-authenticated.
- `apps/graffiti/AGENTS.md`, root `AGENTS.md`, `ARCHITECTURE.md` and `.agents/skills/fate/` describe fate, not tRPC.
- `vp check`, `vp test`, `pnpm run typecheck`, `pnpm run knip` and the full E2E suite pass.
