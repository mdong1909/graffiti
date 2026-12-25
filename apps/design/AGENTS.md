# Graffiti Design

Where screens are tried before they're built: Graffiti's shell and components with made-up data. It has no database, no sign-in and no real records, and it isn't deployed. The [root AGENTS.md](../../AGENTS.md) applies too.

Run it with `pnpm run dev:design` at the root, on port 3001, so it can run beside the app.

## From sketch to app

Each page here shows what the app has now, and sketches are the ways it could change. Every change goes round once:

1. **Start from the mirror.** `/tools/<tool>` always opens on the list of the tool's questions, and each question opens on its mirror: a copy of the app's screen, with the same shared components, layout and states, and made-up data. If it has drifted from the app, fix it before sketching.
2. **Add alternatives, one group per question.** Each new idea is a sketch beside the mirror, and changes only what its question is about. The mirror is always A and never edited to try something out.
3. **The owner picks.** Mark the picked sketch `approved`. Don't build one the owner hasn't picked.
4. **Build it in the app.** What's new in the sketch moves to `packages/*` first, so the app and the mirror draw it with the same component.
5. **Reset the page, in the same PR.** The picked sketch becomes the mirror, brought in line with what was built, in place of the old one. Delete that question's other alternatives. Git keeps them. The page is back to the mirror alone, ready for the next question.

- **Never mix questions in one group.** A request about avatars, filters and statuses is three groups (`alternativesFor: "Filters"`), each with its own A, B, C toggle and its own mirror as A, so the owner can answer one without the others.
- Reset only the question that was answered: what was built goes into the page's one mirror, and the rest of its group is deleted. Groups the owner hasn't decided on stay, with their mirrors updated.
- A PR that changes a mirrored screen without a sketch updates the mirror too.
- A page the app doesn't have yet has no mirror: its sketches stand alone until one is built, then the page resets to a mirror of it.

## Adding a sketch

A sketch is one file, `src/sketches/<tool>/<name>.tsx`, with two exports: `sketch`, which says what it is (`src/sketches/sketch.ts`), and `Sketch`, the page. It shows at `/tools/<tool>/<name>` with no list to update, and `?view=phone` or `?view=bare` shows it at a phone's width or without the bar.

- Draw with the shared components in `@graffiti/ui`. Something new starts in the sketch and moves to `packages/ui` when it's built, never into both apps.
- Draw each sketch as one answer to the question, and say in `tradeOff` what it gives up.
- Give the mirror and its alternatives the same `alternativesFor`, named after the question ("Filters", not "Documents list"), and the same made-up data. They take one place in the lists, with an A, B, C toggle between them, in `order`. The mirror has the lowest `order`, so it's A, and the title "In the app".
- Give it a max width, in the middle of the window: `PageColumn`, a page layout from `packages/shell`, or the app's own column in a mirror. Nothing stretches across a wide window.
- Check it in light, dark, at a phone's width and in a wide window.
- Use obviously made-up people and companies ("Namey McFakerson").
- `status` goes from `draft` to `proposed` to `approved`, and only the owner approves. `approved` marks the one picked. The mirror is `mirror`.
- **Never delete the approved version**, even after its page is built: it becomes the mirror. Delete its alternatives, whatever only they used, and its `alternativesFor` when the page resets, not before it's built.

`src/estate/` holds the made-up estate: its events follow the events table in `.agents/plans/0018_estate-app-architecture.md`, so a feed drawn from them can be built from the real ones.

## User flows

A flow page shows every screen of one thing people do, photographed in the real app on desktop and phone, with a comment under each for the owner to copy back into a chat. "Create a user flow" means one of these: follow [`.agents/skills/user-flow/SKILL.md`](../../.agents/skills/user-flow/SKILL.md). `/tools/settings/invite-flow` is the example, and `src/flows/` is what they share.

A flow's pictures don't follow the app, so take them again when its screens change.

## Emails

`/emails` shows every email the app sends, drawn by the real templates in `packages/email` with made-up data. A template's changes show by themselves. A new template, or a changed subject, recipient or trigger, needs its entry in `src/emails/samples.server.tsx` updated in the same PR.

## Gravity's screens

`/gravity` shows screenshots of gravity to compare with. Each screen in `src/gravity/screens.ts` has four pictures in `public/gravity`, named `<slug>-<desktop|phone>-<light|dark>.webp`.

- Take them only from gravity's demo mode (`aube run dev:demo` in its `apps/gravity`, on port 6173), which shows a made-up company. Its usual dev server on 5173 shows real data: never take one from there.
- Use a window of 1440×900 or 390×844 at twice the pixels, in the `Europe/Lisbon` time zone the demo is set in, with `?scheme=light` or `?scheme=dark` on the address. Wait until nothing is still loading: the first open of a page is slow.
- Leave out screens the demo has nothing for, like its admin pages.

## The design language

`/ui` shows the components in `@graffiti/ui` and the charts in `@graffiti/charts` in each of their states. Each entry has the import to copy. Both are ours to change:

- Components are flat in `packages/ui/src`, with a folder for each family (`people/`, `markdown/`, `long-list/`). A new file needs a line in the package's `exports`.
- Charts are in `packages/charts`, the frame around a page in `packages/shell`, and what they're all built on in `packages/client` and `packages/shared`.
- `src/app/` has the parts that know about people, services and tools.
- An entry is in `src/reference/sections/`, listed in `src/reference/sections/list.ts`, and shows each state worth seeing.
- There is no server: people, teams and links are made up (`src/reference/demoPeople.ts`), and nothing saves. The records are typed loosely in `src/app/records.ts` until their data exists.
