---
name: user-flow
description: Photograph a user flow in the real app, on desktop and phone, and put it in the design app as a page where the owner comments on each screen and copies the comments back. Use when asked to "create a user flow", "show me the flow for X", "screenshot the flow", or to retake or extend one, and when the owner pastes text that starts with "Comments on <flow>".
---

# User flows

A flow is every screen someone goes through to do one thing, in order. The owner reads it in the design app, writes a comment under any screen, presses **Copy comments** and pastes them back into the chat.

`invite` is the example to copy. A flow has three parts:

| Part         | Where                                                           |
| ------------ | --------------------------------------------------------------- |
| The run      | `packages/testing/flows/<slug>.flow.ts`                         |
| The pictures | `apps/design/public/flows/<slug>/<file>-<desktop\|phone>.webp`  |
| The page     | `apps/design/src/sketches/<tool>/<slug>-flow.tsx`, a `UserFlow` |

The page's gallery, comments and copying are `FlowGallery` (`apps/design/src/flows`). Change them there, for every flow, never in one flow's page.

## 1. List the screens

Read the pages, dialogs and emails the flow goes through, then write the list before taking anything. Cover:

- each person in it, as a stage of its own (the one who sends, the one who receives)
- each step before and after it's filled in, and the menus and dialogs on the way
- the emails sent
- what goes wrong: an empty form, a refusal, a link that's used, expired or wrong
- where each person ends up

Use the tool the flow belongs to. Settings and the admin's pages are under `settings`.

## 2. Write the run

`<slug>.flow.ts` is one Playwright test that goes through the flow once.

- `const shoot = createShoot("<slug>")`, then `await shoot(page, "<file>")` at each screen. It takes the phone and the desktop picture of the same moment, waiting until the page stops changing.
- Pass `{ focus: locator }` when the part that matters is down a long page.
- Before each `shoot`, `expect` the thing the picture is about, or it may show the screen before.
- Use the suite's helpers in `packages/testing/e2e/fixtures`: `apiSignin`, `getDevInboxLink`, and `getDevInboxHtml` with `showEmail` for an email. Follow the emailed links, as a person would.
- Sign in as the seeded `admin@graffiti.test`, whose estate is Harbour View. Everyone else gets a plausible made-up name and `makeEmail("jordan.lee")`, so the flow can be taken again.
- Between people, `context.clearCookies()`.
- Name files after what they show (`dialog-filled`), not their number. Comments are kept by file name, so a renamed file loses its comment.

## 3. Take the pictures

The flow uses the dev server that's running, and only adds to its database. It never resets it.

1. In a worktree, `pnpm run setup:worktree` once, if there's no `apps/graffiti/.env`. A new database needs `pnpm run db:seed`, which wipes it: don't run that on one already in use without asking.
2. Start the app from `apps/graffiti`, on the `E2E_PORT` in its `.env`: `pnpm exec vp dev --port <E2E_PORT> --strictPort`.
3. From `packages/testing`: `CI=true pnpm run flow <slug>`.
4. Stop the server you started.

Look at the pictures, all of them, at both sizes. Retake any that caught a placeholder, the wrong part of a page, or a menu that closed when the page changed size.

## 4. Add the page

Copy `apps/design/src/sketches/settings/invite-flow.tsx` and change the `UserFlow`: stages in the order they happen, each with who is doing it, and every file with a label saying what it shows. Screens are numbered from their place (`B2` is the second screen of the second stage). Its `status` is `mirror`, and `tradeOff` says when the pictures were taken.

Open `/tools/<tool>/<slug>-flow` in the design app and check that every picture loads, at both widths. Then give the owner that address, with what stood out while going through the flow.

## When comments come back

They look like this, with the file's name in brackets:

```
Comments on Invite flow

B1 The email (email): say which role they're getting
```

1. Match each to its screen by the file name, since numbers move when screens are added.
2. Fix wording and small faults in the app. A new layout or a real choice goes round as a sketch first ([`apps/design/AGENTS.md`](../../../apps/design/AGENTS.md#from-sketch-to-app)).
3. Take the flow again, and change the date in `tradeOff`.
4. Answer each comment by its number: what changed, or why not.
