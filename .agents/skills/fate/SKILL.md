---
name: fate
description: How Graffiti's pages read and write data through fate (`/fate`) — server types, `byIds` resolvers, roots, mutations, client views, page loaders that prefetch, and E2E calls to `/fate`. Load before adding or changing a fate type, field, root, view, request or mutation, moving a tRPC procedure to fate, or writing a page or E2E spec that reads fate.
---

# Data with fate

Graffiti's pages read and write data through [fate](https://fate.technology) at `/fate`. fate's own docs are in `node_modules/@nkzw/fate/docs/` (start with `guide/core-concepts.md`, `integrations/server.md` and `integrations/void.md`). tRPC stays only for areas that have not moved yet. Team email (`apps/graffiti/src/server/fate/team-email/`) is the reference area: copy its shape.

Two rules bound everything here. **Every type and mutation has a rule in `src/server/fate/policy.ts`** (a permission, or `own`), checked before it runs, and the library function it calls checks the same permission for the record's team. There are **no live updates** (no `/fate-live`, no publishing, no browser persistence).

## Where things live (`apps/graffiti`)

| What                      | Where                                                                                                                                                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The route                 | `routes/fate.ts`: `createFateFetchHandler(fateServer)`, rate limited with `apiFateRateLimit`                                                                                                                                         |
| The server                | `src/server/fate/server.ts` (`fateServer`, `Root`, and `export * from './areas'`)                                                                                                                                                    |
| Registration              | `src/server/fate/areas.ts`, guarded by `areas.test.ts`                                                                                                                                                                               |
| Context                   | `src/server/fate/context.ts`: `viewer` (session user or null), `metadata` (audit metadata, as tRPC's `ctx.metadata`); a disabled user is refused here                                                                                |
| Helpers                   | `src/server/fate/define.ts` (`fateType`, `fateTypeServer`, `readRecord`, `viewerMutation`), `errors.ts` (`withAppErrors`, `toFateError`, `nullWhenNotFound`)                                                                         |
| An area                   | `src/server/fate/<area>/types.ts` and `mutations.ts`; a tool's is `fate.server.ts` and `mutations.server.ts` in `src/tools/<tool>/<part>/` (`src/tools/esignature/documents/`), or `<name>.fate.server.ts` when a folder has several |
| Client views and requests | `src/client/<area>/views.ts`, or a tool's `views.ts` beside its `fate.server.ts`                                                                                                                                                     |
| Page wiring               | `src/server/fate/page-reads.ts` (`loadFatePage`), `src/client/fate/app-fate-page.tsx` (`AppFatePage`), `src/client/fate/unwrap-mutation.ts`                                                                                          |
| The generated client      | `.fate/client.generated.ts`, written by `fate generate` (in `typegen` and `typecheck`) and by the Vite plugin; gitignored                                                                                                            |

## Server

- **A type** is a data view plus a loader. In the area's `types.ts` (`fate.server.ts` in a tool): `dataView<Record>('Name')({...})`, `export type Name = Entity<typeof view, 'Name', { nested: ... }>`, and `fateType<Record>({ view, byIds, root? })`. Default-export the area's types as an array.
- **`byIds({ ctx, ids, plan })`** returns the records the viewer may see and leaves out the rest; never throw for "not yours". Call the same library function the tRPC procedure called, with `requireViewer(ctx).id`. Use `.catch(nullWhenNotFound)` where the library throws `NOT_FOUND` for "not yours". `fateType` wraps `byIds` in `withAppErrors`, so any other `AppError` becomes a fate refusal.
- **Ids are strings on the wire.** A numeric id (team) arrives as `'12'`; convert with `Number(id)`.
- **A root** (`root: { name, id(ctx, args) }`) turns arguments into one id (`team({ url })` → the team's id). Return `null` for none; the page gets `null`. Every registered type also gets a by-id root named after it (`teamMember`, `teamMembersPage`) unless a root has that name.
- **Nested data** is embedded in the record: a list field is an array of child records declared with `list(childView)`, a single record with `reference(view, { from: 'fooId' })`. Load a costly list only when selected: `hasNestedSelection(plan.selectedPaths, 'members')`.
- **A list that loads as it's scrolled**: give the type a `maxPageSize`, and have `byIds` read `plan.root.relations.get('events')?.window` and return `take` rows after `cursor` (the last row's `id`). The client view names its page with `args: { first: 20 }`, and `useListView` returns `loadNext` as its second value, which `LongList` takes as `loadAfter`. The feed (`src/tools/feed/fate.server.ts`) is the example.
- **Record values**: dates as ISO strings; JSON columns as JSON text (fate reads an array of objects in a record as a list of records and refuses it for having no `id`); a paged table as its own type keyed by its filters (`team/args-record-id.ts`).
- **Mutations** go in the area's `mutations.ts` (`mutations.server.ts` in a tool) as `export const <area>Mutations = { '<type>.<verb>': viewerMutation({ type, input, resolve }) }`. `input` is a Zod schema named `Z[Name]InputSchema`; anything the tRPC procedure read from a header (the team id) is an input field. `resolve` calls the library function, which checks the permission for the record's team, and returns `readRecord(ctx, view, record, selection)`. A result that is not a stored record gets its own data view and is not registered as a type.
- **Register** the area in `areas.ts`: import its default types into `AREA_TYPES`, spread its mutations into `AREA_MUTATIONS`, and `export *` both files. fate's generator runs `server.ts` in Node, where `import.meta.glob` does not exist, so registration is by hand; `areas.test.ts` fails until it is done. Then give each new type and mutation its rule in `policy.ts`; `policy.test.ts` fails until you do, and without one everyone is refused.

## Client

- **Views** (`view<Name>()({...})`, in the `views.ts` above) select fields. A list field is `{ items: { node: ChildView } }`; keep that object in its own constant, because `useListView(ListView, record.list)` takes it, and read the nodes with `useViews(ChildView, items.map(({ node }) => node))`. Spread results into a new array before handing them to a mutable prop (`DataTable`'s `data`).
- **Requests** are functions returning `{ root: { args, view } } as const` so the loader and the page share one.
- **Mutations**: `const fate = useFateClient()`, then `await unwrapMutation(fate.mutations.team.update({ input, view }))`. fate answers a 400 or 404 in `{ error }` and throws 401, 403 and 5xx; `unwrapMutation` throws both, so `catch (error) { AppError.parseError(error) }` sees the library's `AppError` code. `delete: true` removes the record from every cached list; after a create, refetch the list with `useRefetch(request)`.
- The provider is `VoidFateClient` in `pages/layout.tsx` (`userId` as a string, `durableMutations={[]}`, no `persistence`).

## Pages

1. The loader checks the session and the permission first (`await requirePermission(c, "estate.manage")`), then `loadFatePage(c, (fate) => fate.request(request))`, and returns that with what the page needs to rebuild its requests (an envelope's id). A root about the viewer's team takes no team argument: it asks `ctx.getMembership()`.
2. The page renders `<AppFatePage {...page} record={id}>{(mode) => <Content mode={mode} />}</AppFatePage>`; `Content` calls `usePageRequest(request, { mode })` and `useView`. Components further down call `usePageRequest(request)` and inherit the mode.
3. A full load renders from the snapshot; a client navigation (`loadFatePage` returns `navigated`) fetches in the browser behind the preview spinner.
4. Server-rendered rows are visible before React hydrates them: an E2E test that clicks one right after `goto` or `reload` waits with `waitForHydration(page, 'tbody tr')`.

## E2E

- `packages/testing/e2e/fixtures/fate.ts`: `callFate(pageOrApi, { kind: 'query', name, args, select })` or `{ kind: 'mutation', name, input, select }`, with the page's cookies and the app origin. `select` is dotted paths; a list's `items.node` is left out (`members.email`, not `members.items.node.email`).
- The answer is `{ ok: true, data }` or `{ ok: false, error: { code, message, issues } }`; a root the viewer may not read is `{ ok: true, data: null }`. `AppError.parseFromJSON(error.issues?.appError)` gives the library's code. A signed-out call is `UNAUTHORIZED` at HTTP 200.
- Cover the adversarial path for every moved area: signed out, another team's record, a role without the permission, a membership that ended. `api/roles/role-access.spec.ts` lists the refused calls per role; add new mutations there.

## Traps

- `vite.config.ts` must keep `ssr.noExternal: ['void-fate']` and exclude `void-fate`, `react-fate/client` and `@nkzw/fate/client` from prebundling, or pages fail with "@nkzw/fate/client is generated by the fate Vite plugin".
- `tsconfig.json` includes `.fate/client.generated.ts` by name (a bare `.fate` is not picked up) and sets `allowImportingTsExtensions`, since the generated file imports `server.ts` with its extension.
- `@nkzw/fate/server`'s types import `@trpc/server`, which pnpm installs as fate's peer; the app has no direct dependency on it.
- Mutation types come from `typeof fateServer`, so a mutation map built at runtime loses its types: list mutations statically.
- Run `pnpm run typegen` after changing a type, root or mutation; until then the client's types are the old ones.
