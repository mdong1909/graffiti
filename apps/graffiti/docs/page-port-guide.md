# Page port guide

The recipe for porting a React Router route to a Void page. Read it with `node_modules/void/docs/guide/pages-routing/{overview,loaders,layouts,head,errors}.md`. The page-group agents (P2-A1 to A7) follow it so nobody edits a shared file.

## What already exists

- **Root layout** `pages/layout.tsx`: theme, user preferences, tooltips, toaster, `SessionProvider` (fed from shared data, refreshes on navigation and focus), `VoidFateClient`.
- **Shared data** (`middleware/08.shared.ts`, read with `useShared()`): `theme`, `disableAnimations`, `userPreferences`, `session` (`AppSession | null`: `session`, `user`, `organisations`) and `banner`. It also puts `window.__ENV__` (`createPublicEnv()`) in the head, so `env('NEXT_PUBLIC_…')` works in the browser, and `class="graffiti-branded"` on `<body>` for `/sign/*`, `/d/*`, `/report/*`.
- **Group layouts**: `pages/(authenticated)/layout.tsx` (header, banners, verify-email banner, org and team lookup from the URL, 404 for an unknown org or team), `(unauthenticated)`, `(recipient)`, `(share)`, `(profile)`. A page in `pages/(authenticated)/…` gets that layout and the root layout; the group name is not part of the URL.
- **Not-found and error pages**: `pages/_not-found.tsx`, `pages/_error.tsx`. A loader returns `c.notFound()` to show the first.
- **Session guards**: `middleware/07.sections.ts` redirects `/settings`, `/t/*` and `/o/*` to `/signin` when signed out and `/admin` to `/` for a non-admin. A page loader and action must still check on their own (see below).

## Files you must not edit

`pages/layout.tsx`, every `pages/(group)/layout.tsx`, `pages/_error.tsx`, `pages/_not-found.tsx`, `middleware/*`, `src/server/setup.ts`, `void.config.ts`, `vite.config.ts` (root), `tsconfig.json`, `tailwind.config.ts`, `src/server/require-session.ts`, `src/client/layout-mode.ts`, and `docs/decisions.md` outside your own `## P2-A<n> progress` section. If a shared file needs a change, say so in your report instead.

## File naming

React Router `_authenticated+/t.$teamUrl+/documents.$id._index.tsx` becomes

```
pages/(authenticated)/t/[teamUrl]/documents/[id]/index.tsx
pages/(authenticated)/t/[teamUrl]/documents/[id]/index.server.ts
```

- `$param` becomes `[param]`, `.` between segments becomes `/`, `_index` becomes `index`.
- The pathless group maps to a `(group)` directory: `_authenticated+` to `(authenticated)`, `_unauthenticated+` to `(unauthenticated)`, `_recipient+` to `(recipient)`, `_share+` to `(share)`, `_profile+` to `(profile)`.
- A nested layout (`o.$orgUrl._layout.tsx`, `settings._layout.tsx`) becomes `layout.tsx` in that directory. It receives `children` where React Router rendered `<Outlet />`. You own nested layouts below the group layout; the group layout itself is shared.
- `pages/(unauthenticated)/o/[orgUrl]/signin.tsx` and `pages/(authenticated)/o/[orgUrl]/…` may share the `o/[orgUrl]` path: groups only merge directories.
- Non-page routes (resource routes, `*.ts` with a `loader` only) become `routes/…` handlers.

## Loader and props

`loader` moves to the `.server.ts` file next to the page. Return the data directly: Void keeps `Date`, `bigint`, `Map`, `Set` and `undefined` across SSR, hydration and navigation, so **`superLoaderJson` and `useSuperLoaderData` are gone**. Delete them from the page; do not port them.

```ts
// index.server.ts
import { defineHandler } from 'void';
import type { InferProps } from 'void';

import { requireSession } from '../../../src/server/require-session';

export type Props = InferProps<typeof loader>;

export const loader = defineHandler(async (c) => {
  const { user } = requireSession(c);
  const teamUrl = c.req.param('teamUrl');

  return { team: await getTeamByUrl({ userId: user.id, teamUrl }) };
});
```

```tsx
// index.tsx
import type { Props } from './index.server';

export default function Page({ team }: Props) { … }
```

- Use `requireSession(c)` from `src/server/require-session.ts` in every loader and action of an authenticated page. It redirects a signed-out visitor to `/signin` and returns the `SessionState` (`user.id` is a number). `getOptionalSessionState()` is the signed-out-friendly version.
- `getCurrentUser()` from `src/server/request-state.ts` gives the Void user and the preferred team URL without a lookup.
- Team and organisation lookups are the library ones, unchanged: `getTeamByUrl({ userId, teamUrl })`, `getOrganisationSession({ userId })`. They throw `AppError`; turn "not found" into `c.notFound()` (`.catch(() => null)` first).
- Params: `c.req.param('teamUrl')` on the server, `useParams()` from `@void/react` in components.
- The old `loaderData` argument and `useLoaderData()` become props.

### Search params

`useSearchParams` and `nuqs` are replaced by `usePageQuery()` from `@void/react` when the page validates its query (export `exposeQuery = true` and use `defineHandler.withValidator({ query })`, see `guide/type-safety.md#page-query`). `useSearchParams` from `src/client/use-search-params.ts` still works for components that only need the raw `URLSearchParams` and a setter; prefer `usePageQuery` for pages. `useUpdateSearchParams` lives in `src/client`.

### Redirects

A loader returns `c.redirect('/path')` (or throws `new HTTPException(302, { res: c.redirect(...) })` from a helper). React Router's `throw redirect()` and `<Navigate>` redirects of a whole page become loader redirects; keep `router.visit()` for redirects that depend on client state.

### Head and meta

A `meta` export becomes a `head` export in the `.server.ts` file; the title template adds ` - Graffiti`:

```ts
import { defineHead } from 'void';

export const head = defineHead(() => ({ title: 'Documents' }));
```

The default description, Open Graph and Twitter tags are in `void.config.ts`; `appMetaTags()` is gone. Use `useHead()` from `@void/react` for head data a component only knows in the browser. `noindex` is a `meta` entry: `{ name: 'robots', content: 'noindex' }`.

### Client-only pages

PDF viewer, Konva editor and similar: `export const ssr = false;` in the `.server.ts` file, or lazy-load the component (`overview.md#lazy-components`).

### Layout flags

`handle: { layoutMode, hideAppHeader }` and `useChildRouteFlags` are gone. The authenticated layout derives both from the path (`src/client/layout-mode.ts`: `/settings`, `/admin`, `/o/*/settings` and `/t/*/settings` are `settings` mode; the editor path hides the header). Nested layouts that used `layoutMode` call `useLayoutMode()`.

### Actions

Mutations go through fate (`apps/graffiti/AGENTS.md`, "Data through fate"). A React Router `action` becomes `definePageAction` or an `action` export in the `.server.ts` file (`actions-and-forms.md`); check `requireSession(c)` there too.

### Auth in forms

Forms that used `authClient` from `@graffiti/auth/client` call `auth` from `void/client` (`auth.signIn.email`, `auth.signOut`, `auth.sendVerificationEmail`, …). The package is gone.

## Components

Shared components live in `apps/graffiti/src/components/**` (moved from `app/components`), providers in `src/providers`, helpers in `src/utils`, types in `src/types`. `~/` now means `src/`, so `~/components/...` imports are unchanged. 

- **Typecheck and lint:** `src/components` is part of both. Fix every error in the components your page pulls in; do not widen `exclude` or `ignorePatterns`.
- **Typed routes are on.** A literal `href` must match a page. Build dynamic paths with `routeUrl('/o/[orgUrl]/settings/teams', { params: { orgUrl } })`. A path computed from `@graffiti/lib` helpers such as `formatDocumentsPath()` or a search string is a plain `string`: pass it through `toHref()` from `~/client/href`.
- Import components with `~/components/...` or a relative path. Never import `react-router`, `nuqs`, `remix-themes` hooks other than the root layout's, or `@graffiti/auth`.
- Packages (`packages/*`) never import `@void/react` or `void/*`: pass what they need in as props or parameters.

## Deleting the old route

When a page is ported, `git rm` its `app/routes/...` file (and its `+types` use goes with it). Delete route files only for pages you ported. A route file is "yours" when it sits under your group in the plan's P2-A table.

## Worked example

`app/routes/_authenticated+/t.$teamUrl+/_index.tsx` (belonged to P2-A3's team home) became:

```
pages/(authenticated)/t/[teamUrl]/index.server.ts   // requireSession, redirect to the documents list
pages/(authenticated)/t/[teamUrl]/index.tsx         // renders nothing; the loader always redirects
```

Also `pages/index.server.ts` (the old `_index.tsx`): signed out goes to `/signin`, signed in goes to the preferred team's documents (`src/server/landing-path.ts`, unit-tested), else `/settings/organisations`.

## Checks before you hand over

`pnpm run typegen`, `pnpm --filter graffiti run typecheck`, `pnpm run lint`, `pnpm test`, and a `vp dev` request for your pages (no Postgres here, so signed-out redirects and 404s are what you can see). Add unit tests for pure helpers and E2E specs for behaviour that crosses I/O, per `AGENTS.md`.
