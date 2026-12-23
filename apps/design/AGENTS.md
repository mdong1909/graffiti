# Graffiti Design

Where screens are tried before they're built: Graffiti's shell and components with made-up data. It has no database, no sign-in and no real records, and it isn't deployed. The [root AGENTS.md](../../AGENTS.md) applies too.

Run it with `pnpm run dev:design` at the root, on port 3001, so it can run beside the app.

## Adding a sketch

A sketch is one file, `src/sketches/<tool>/<name>.tsx`, with two exports: `sketch`, which says what it is (`src/sketches/sketch.ts`), and `Sketch`, the page. It shows at `/tools/<tool>/<name>` with no list to update, and `?view=phone` or `?view=bare` shows it at a phone's width or without the bar.

- Draw with the shared components in `@graffiti/ui`. Something new starts in the sketch and moves to `packages/ui` when it's built, never into both apps.
- Draw each sketch as one answer to the question, and say in `tradeOff` what it gives up.
- Give alternatives for the same thing the same `alternativesFor` ("Long form") and the same made-up data. They take one place in the lists, with an A, B, C toggle between them, in `order`. Include the one they're alternatives to.
- Check it in light, dark and at a phone's width.
- Use obviously made-up people and companies ("Namey McFakerson").
- `status` goes from `draft` to `proposed` to `approved`, and only the owner approves. `approved` marks the selected version.
- **Never delete a sketch after one is selected**, whether it was picked, built or passed over, so the owner can compare the selected version with its alternatives later. Keep them all under the same `alternativesFor`; the ones not picked keep the status they had.

`src/estate/` holds the made-up estate: its events follow the events table in `.agents/plans/0018_estate-app-architecture.md`, so a feed drawn from them can be built from the real ones.

## The design language

`/ui` shows the components in `@graffiti/ui` and the charts in `@graffiti/charts` in each of their states. Each entry has the import to copy. Both are ours to change:

- Components are flat in `packages/ui/src`, with a folder for each family (`people/`, `markdown/`, `long-list/`). A new file needs a line in the package's `exports`.
- Charts are in `packages/charts`, the frame around a page in `packages/shell`, and what they're all built on in `packages/client` and `packages/shared`.
- `src/app/` has the parts that know about people, services and tools.
- An entry is in `src/reference/sections/`, listed in `src/reference/sections/list.ts`, and shows each state worth seeing.
- There is no server: people, teams and links are made up (`src/reference/demoPeople.ts`), and nothing saves. The records are typed loosely in `src/app/records.ts` until their data exists.
