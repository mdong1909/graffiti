---
date: 2026-12-24
title: Merge esignature into Files, with the file as the primitive
revised: 2026-12-24, after [`0022_simplify-signing.md`](0022_simplify-signing.md) and the owner's new home page
status: steps 1 to 9 done except the merged list, which steps 7 to 12 replace
---

## Goal

The app opens on its files. `/` shows the Graffiti wordmark and a tile for every file, as Google Drive does. Signing is something you can do with a file, and the search bar in the shell is the only way to search or filter anything.

```
Done     Files:  upload ▶ [request signatures ▶ sent ▶ sealed] ▶ the same file, now signed

Left     /esignature  a second list  ─┐
         /files       a table         ├──▶  /             wordmark and tiles
         3 search boxes and filters  ─┘     /?file=[id]   the side panel, signing included
                                            the shell's search, for everything
```

**Done when** someone signs in and sees their files as tiles, uploads a PDF, requests signatures from its panel, and finds it again from the search bar. There is no eSignature entry, no `/files` table and no other search box.

## Owner decisions (2026-12-24)

Don't reopen these without the owner.

1. **The signed PDF is the same file.** It becomes the file's newest version, and the upload is kept as the first.
2. **One file is one PDF, and one request is for one file.** 0022 dropped sending several PDFs together.
3. **Everyone in the estate can upload.** Only agents and the admin can request signatures.
4. **PDFs first.** Photos and Office files come straight after the merge, and the tables allow for them from the start.

Added after the simplification:

5. **`/` shows the Graffiti wordmark and the files as tiles,** like Google Drive.
6. **The search bar in the shell is the only filter and search, for everything.** No page has its own search box, filter buttons, tabs or period picker.
7. **A file opens as it does now,** in the panel at the side, over the tiles. It gets no page of its own. Signing goes in the panel.
8. **What needs something from you is on top of home in piles,** with no heading: to sign, refused, ending within 30 days, drafts. Every other file is a short tile.

Decision 6 settles the question about the merged list: the tabs (B) are a filter, so they go, and the notice (A) only ran a search. None of `merged-notice`, `merged-tabs` and `merged-cards` is built.

### Proposed, for the owner to confirm

| Question                | Proposal                                                                                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| What does searching do? | Matches drop down while you type, with pages and people. Enter shows every matching file as tiles, at `/?q=lift`. Statuses are words you can type: `draft`, `waiting`, `ended` |
| Is there still a table? | No. Tiles are ordered newest first. This gives up sorting by end date, so "what ends next" has no screen until reminders exist                                                 |

### Earlier decisions this changes

From [`0019_files-feature.md`](0019_files-feature.md):

- **1. Only contracts signed in the app, unfinished ones stay in `esignature`:** Files holds uploads and unfinished contracts too.
- **2. Everything filed counts as a contract:** a file is a contract once it's signed here or someone gives it dates. A plain upload has no status.
- **3. Filed contracts can't be deleted:** still true, and it now covers anything that was ever sent. Other files can be deleted.

From [`0018_estate-app-architecture.md`](0018_estate-app-architecture.md): `esignature` stops being a tool, and "a finished file is filed by copying it" goes away.

From 0019's decision 4 and "The screen": tiles replace the list, the panel beside it stays, and the one search box moves to the shell.

Everything else holds: no folders, no filters, and all the signing and locking rules. Files have no dates or Ongoing and Ended statuses since 2026-12-26 (see [`0019_files-feature.md`](0019_files-feature.md)), so what is said of them below no longer holds.

## How it works

### Records

| Table                            | Change                                                                                                                                                                                                            |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `File`                           | Replaces `FiledDocument`. Keeps its name, description, vendor, area, dates and who set them. Adds who uploaded it, its content type and `deletedAt`. `signedAt` can be empty. `sourceTool` and `sourceId` go away |
| `FileVersion`                    | Replaces `FiledDocumentFile`. One stored object that never changes: `UPLOADED` or `SIGNED`, its R2 key, its page count before sealing's own pages, who added it and when                                          |
| `EnvelopeItem`                   | Gains `fileId`, required. This is the only link between the two sides                                                                                                                                             |
| `Envelope`, `Recipient`, `Field` | Unchanged. An envelope is now "a request for signatures" on one file                                                                                                                                              |
| `DocumentData`                   | Unchanged. It stays signing's working copy                                                                                                                                                                        |

In TypeScript the row is `FileRecord`, because `File` is already the browser's type.

**`DocumentData` stays on purpose.** Sealing, page contents and remote signing all rewrite it as they go, in about 40 files. Signing starts by making its own prepared copy from the file, and hands back one finished PDF. That keeps the riskiest code nearly untouched.

**The upload is kept exactly as it was.** Today a PDF is flattened before it's stored, so the original bytes are lost. Files stores what was uploaded, and the flattening moves to signing's copy.

### Rules

- **The file shown** is the newest `SIGNED` version, else the newest `UPLOADED` one.
- **One live request per file.** A file in a draft, sent or completed request can't join another. After a refusal or cancellation it can, starting from the upload again. Check this under a lock on the `File` row, and always lock the envelope before the file.
- **Once sent, the PDF can't be replaced.** While it's a draft, replacing it in the editor adds an `UPLOADED` version.
- **Anything ever sent stays.** `EnvelopeItem.fileId` uses `onDelete: restrict`, so the database refuses too. A refused or cancelled contract keeps its file.
- **Throwing away a draft request keeps the file.** Today, deleting a draft deletes the document.
- **Renaming a file doesn't change what was sent.** `Envelope.title` and `EnvelopeItem.title` start from the file's name and lock as they do now.
- **A refused contract** keeps showing the upload. The stamped copy stays with its signing history.

### Sealing writes to the file directly

The transaction that completes the envelope also adds the `SIGNED` version, sets `signedAt`, and fills the vendor when it's empty and only one signer is from outside. It happens in both places sealing ends: `finalize-seal` in `seal-document.handler.server.ts`, and `finalize-tsp-completion.server.ts`.

- The filing job, its hourly sweep, the second copy of every PDF and the delay before a contract shows up in Files all go away.
- The version points at the sealed object, which nothing overwrites or deletes. Adding the same key twice does nothing, because a job step can run again.
- **This fixes a bug.** When an admin reseals a completed contract, filing skips it because it's already filed, so Files keeps the old PDF. Now the resealed PDF becomes the newest version.

### Status

Worked out, never stored. One pure function takes the file, its latest request and today:

| The file                       | Shows                                      |
| ------------------------------ | ------------------------------------------ |
| Uploaded, never sent, no dates | Nothing                                    |
| In a request                   | Draft, Waiting (1 of 3 signed), or Expired |
| Refused or cancelled           | Refused, Cancelled                         |
| Signed here, or has dates      | Ongoing or Ended, as now                   |

### Screens and addresses

| Now                              | After                                                     |
| -------------------------------- | --------------------------------------------------------- |
| `/`, which only redirects        | The wordmark, what waits for you, and every file as tiles |
| `/files`, `/esignature`          | Gone                                                      |
| `/esignature/[id]`, `/logs`      | The side panel, at `/?file=[id]`                          |
| `/esignature/[id]/edit`          | `/files/[id]/edit`                                        |
| `/sign/[token]`, `/share/[slug]` | Unchanged, so vendors see no difference                   |

The app is in production now (#158), so emails already sent link to `/esignature/[id]`. Steps 10 and 11 redirect the old addresses.

**Home.** The wordmark is `GraffitiLogo`, which `packages/ui` already has. Upload, drop anywhere and Trash stay. A tile shows the first page, the name, and the status or the day it was added. Its menu has what `getDocumentActions` allows, and ticking tiles gives the bulk download, cancel and delete that 0022 keeps. Phones get two tiles across. Someone with no membership still goes to `/settings`.

**An open file.** The panel Files has now: the PDF or its details on two tabs, arrows to the next file, and full screen. Details gains who has signed and who is next, and the history. Beside the tabs are the status, a menu and a main button that follows the status: Request signatures, Continue draft, Sign or Resend. A file refused and then sent again shows its latest request, with the earlier one in its history. `/?file=[id]` opens it, which gives emails and search something to link to.

**Navigation.** The Files entry points at `/`. `getToolForPath` and `getSection` match on `href` plus a slash, so a tool at `/` needs its other pages named (`/files`), or it would match nothing or everything.

### Search

One box in the shell, on every page: a real input, where today a button opens the command menu. `SearchBox` in `packages/shell` already does this and only the design app uses it. ⌘K puts the cursor in it. On a phone the icon opens it across the width.

- **One matcher.** `/api/search` finds files with what the Files list searches now (`matchesWords`: name, vendor, area, status, people and dates), plus signers' names and emails. The tiles at `/?q=` use the same function, so the two can't disagree.
- It loads the estate's files and matches in code, as the list does now. 0019's step 4 moves it to Postgres with the words inside PDFs, behind the same function.
- Tools, settings, the theme and the admin's people stay in it, as in the command menu.
- **Admin lists lose their own boxes too:** documents, users, teams, team statistics and one team's people. While one is open, Enter in the shell's box searches it through the `query` or `term` already in its address.
- Pickers inside a form or dialog stay, such as choosing a signer. They fill in a field and don't filter a page.

### Previews

A tile needs a picture of page one, and nothing makes one today. The Worker can't draw PDF pages; only the browser does, with pdf.js.

- **The browser draws it while uploading** and sends it with the PDF. The Worker checks that it is an image, limits its size, re-encodes it with the Images binding and stores it on the `FileVersion`. Replacing a draft's PDF does the same.
- A signed version shows the picture of the upload it came from, since sealing runs in the Worker.
- With no picture (a seed, a PDF that needs a password), the tile shows a file icon.
- It is served like the PDF: `files.view`, private, never cached. The trash job removes it with its PDF.
- Drawing every tile from its PDF on each visit was the alternative. It needs no storage, but downloads every contract to show the page.

### Code

- `src/tools/esignature` stays where it is and loses its `tool.ts`, as `feedback` has none. It holds about 400 files, and moving them would bury the real changes.
- **`esignature` depends on `files`:** it reads a file's PDF, and adds the signed version through functions in `src/tools/files`.
- **`files` asks `esignature` for the signing state of some files,** to start a request, and for the parts of the panel that show signers and history. Neither side reads the other's tables.
- Shared PDF viewing stays in `esignature/viewer`, which Files already uses.

### Permissions

| Permission                           | Allows                                                   | Who                    |
| ------------------------------------ | -------------------------------------------------------- | ---------------------- |
| `files.upload` (new)                 | Upload, and delete your own file if it was never sent    | Admin, agents, council |
| `files.manage`                       | As now, plus deleting anyone's file if it was never sent | Admin, agents          |
| `files.view`, `files.tag`            | As now                                                   | Admin, agents, council |
| `esignature.view`, `esignature.send` | As now                                                   | As now                 |

The signing permissions keep their names: they say what someone may do, not which tool they are in.

## Steps

Each is one pull request with its tests, and the app works after every one.

**Done.** 0 and 1 (the open signing PRs, and sketches of the merged list). 2, uploads ([mdong1909/graffiti#142](https://github.com/mdong1909/graffiti/pull/142)). 3, signing on top of files ([mdong1909/graffiti#143](https://github.com/mdong1909/graffiti/pull/143)). 5, trash ([mdong1909/graffiti#146](https://github.com/mdong1909/graffiti/pull/146)). 6, signing's folders ([mdong1909/graffiti#145](https://github.com/mdong1909/graffiti/pull/145)). Step 4, one list, is replaced by the steps below.

**0022 has merged** (#147 to #153), so nothing here waits for it any more.

**7. Sketch it in `apps/design`.** Drawn in the design app under Files, as two questions with a toggle each: "Home" (the files that need something from you as bare pages on top, in one row, by kind or in piles, or as a yellow task list; the owner picked piles, with no heading) and "How a file opens" (the owner kept the side panel, so its alternatives are gone). A is the app today. The owner picked short tiles for every other file, four across in gravity's 880px column, and an Upload button that is only its icon on phones. Home with the wordmark and tiles, the search box in the shell with its dropdown and results, an open file, and phones. Delete the three merged-list sketches. The owner agrees it before step 10.

**8. Search in the shell. Done.** `SearchBox` replaced the button and command menu, and fate's `fileSearch` finds files (`src/tools/files/search.fate.server.ts`). A file opens at `/?file=[id]`. Enter opens the first result until step 11 adds `/?q=`. It shows the newest 8 and says how many there are.
Tests: finds a file by vendor, status, date and signer; another estate's files and the trash never show; a council member gets no admin results.

**9. Previews. Done.** The picture on `FileVersion` (`previewKey`), drawn by `src/tools/files/read-upload.ts` on every way of uploading and served at `/api/files/preview/[version id]`. Nothing shows it until step 11, and files added before this step have none.
Tests: something that isn't an image is refused and the PDF still uploads; another estate's preview doesn't open; the trash job removes it unless another file uses it.

**10. Signing in the panel. Done.** The side panel takes over signing's `/esignature/[id]` and `/logs`, and the editor moves to `/files/[id]/edit`. Until step 11 the panel stays on `/files`, with the open file in its address (`/files?file=[id]`). Point emails, search and the editor's full-window rule at them. 28 E2E files name `/esignature`, so change their shared helpers first. Two PRs: the panel has the last request's signers, history and actions (`src/tools/esignature/documents/file-signing.tsx`), then the addresses moved, with redirects from the old ones, and the panel shows earlier requests, the placed fields and the audit log. The `/esignature` list still links through the old addresses until step 11 deletes it.
Tests: a file sent again after a refusal shows both requests; nobody is given another signer's link; another estate's file doesn't open.

**11. Home.** Two PRs. The first puts tiles at `/`, what waits for you, `/?q=`, Upload, Trash and bulk actions in place of the `/files` table (**done**, `src/tools/files/files-home.tsx`). A tile's menu has what needs no request loaded; reminders and signing links stay in the panel. The second does the rest. Delete the `/files` table and the `/esignature` list, with their filters, search boxes and the queries only they used, and `esignature/tool.ts` (**done**). A contract whose signer has left is a pile of its own, "Signer left", in place of the notice over the list. Picked files download one by one, where the list made a zip.
Tests: the status of each kind of file; a council member finds and signs what waits for them; it shows only when it is their turn; council members see no send actions.

**12. The admin lists. Done.** Their search boxes are gone. While one is open, the first thing the header's search offers is that list, so Enter searches it (`src/client/navigation/searched-lists.ts`). The role, period and date filters stay.

Then 0019 carries on from its step 4 (searching inside PDFs) and step 5 (AI fills in details). Photos and other file types follow, and need previews of their own.

## Risks

- **Step 10 removes the page where contracts are managed.** Every action there needs a home in the panel first: resend, copy links, replace a signer, duplicate, cancel, and the certificate download. The signing E2E suite must pass with only its helpers edited.
- **A preview comes from the uploader's browser,** so it could show something the PDF doesn't. Only members upload, and anyone signing opens the PDF itself. Never show a preview on a signing page.
- **Council members can now add files that agents send.** Signing must make its copy through the same PDF checks uploads go through today, at the moment of the request. A password-protected PDF can be stored, but requesting signatures on it is refused with a clear message.
- **Home loads every file at once,** and so does each search. That suits an estate's contracts, not years of uploads. 0019's step 4 moves search to the server. Do that before adding photos.
- **Signing's list can show documents from another estate,** when the team's email address was asked to sign. Files only shows its own estate's, so those are reached from their email. One installation serves one estate, so this shouldn't come up.
- **Security notes.** Steps 8, 9 and 10 change search, file serving and who opens what, so each updates `SECURITY.md`.

## Not in this plan

- Renaming `Envelope`, or moving `esignature`'s code.
- Folders, sharing rules and council-only files.
- Upload links for contractors.
- Tasks and notifications. The "waiting for you" list should later come from them.
