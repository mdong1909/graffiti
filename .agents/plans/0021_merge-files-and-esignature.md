---
date: 2026-12-24
title: Merge esignature into Files, with the file as the primitive
status: approved, step 1 in progress
---

## Goal

There is one tool, **Files**. You upload a file, and signing is something you can do with it if it's a PDF. The file stays one row from upload to signed contract, and its status changes along the way.

Today they are two tools with two lists. Signing owns the PDF until it's sealed, then a background job copies it into Files. You can't upload to Files at all.

```
Today    eSignature: upload ▶ draft ▶ sent ▶ sealed ──copy──▶ Files: a second record

After    Files:      upload ▶ [request signatures ▶ sent ▶ sealed] ▶ the same file, now signed
                              └── optional, PDFs only ──┘
```

**Done when** someone uploads a PDF to Files, requests signatures from there, and after the last signature the same row opens the signed PDF. There is no eSignature entry in the navigation and no second list.

## Owner decisions (2026-12-24)

Don't reopen these without the owner.

1. **The signed PDF is the same file.** It becomes the file's newest version, and the upload is kept as the first.
2. **One file is one PDF.** PDFs sent together are separate rows that link to each other, so a contract and its annex each have their own vendor, area and dates.
3. **Everyone in the estate can upload.** Only agents and the admin can request signatures.
4. **PDFs first.** Photos and Office files come straight after the merge, and the tables allow for them from the start.

### Earlier decisions this changes

From [`0019_files-feature.md`](0019_files-feature.md):

- **1. Only contracts signed in the app, unfinished ones stay in `esignature`:** Files holds uploads and unfinished contracts too.
- **2. Everything filed counts as a contract:** a file is a contract once it's signed here or someone gives it dates. A plain upload has no status.
- **3. Filed contracts can't be deleted:** still true, and it now covers anything that was ever sent. Other files can be deleted.

From [`0018_estate-app-architecture.md`](0018_estate-app-architecture.md): `esignature` stops being a tool, and "a finished file is filed by copying it" goes away.

Everything else holds: no folders, one search box, the panel beside the list, who confirms dates, and all the signing and locking rules.

## How it works

### Records

| Table                            | Change                                                                                                                                                                                                            |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `File`                           | Replaces `FiledDocument`. Keeps its name, description, vendor, area, dates and who set them. Adds who uploaded it, its content type and `deletedAt`. `signedAt` can be empty. `sourceTool` and `sourceId` go away |
| `FileVersion`                    | Replaces `FiledDocumentFile`. One stored object that never changes: `UPLOADED` or `SIGNED`, its R2 key, its page count before sealing's own pages, who added it and when                                          |
| `EnvelopeItem`                   | Gains `fileId`, required. This is the only link between the two sides                                                                                                                                             |
| `Envelope`, `Recipient`, `Field` | Unchanged. An envelope is now "a request for signatures" on one or more files                                                                                                                                     |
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

| Now                              | After                                                 |
| -------------------------------- | ----------------------------------------------------- |
| `/files`                         | The one list, with an Upload button and drop anywhere |
| `/esignature`                    | Gone                                                  |
| `/esignature/[id]`               | `/files/signing/[envelopeId]`                         |
| `/esignature/[id]/edit`, `/logs` | `/files/signing/[envelopeId]/edit`, `/logs`           |
| `/sign/[token]`, `/share/[slug]` | Unchanged, so vendors see no difference               |

- The panel beside the list gains a **Signing** tab: who has signed, who is next, and the history. Its main button follows the status: Request signatures, Continue draft, Sign, or Resend.
- Several files can be ticked and sent together as one request.
- The list has to say what is waiting for your signature. Signing's Inbox filter does that today, and council members rely on it. Step 1 decides how it looks.
- `/files?file=<id>` opens the list with that file's panel, for links in emails.
- No redirects from `/esignature`: the app has never been deployed.

### Code

- `src/tools/esignature` stays where it is and loses its `tool.ts`, as `feedback` has none. It holds about 400 files, and moving them would bury the real changes.
- **`esignature` depends on `files`:** it reads a file's PDF, and adds the signed version through functions in `src/tools/files`.
- **`files` asks `esignature` for two things:** the signing state of some files, and to start a request. Both are plain functions, and neither side reads the other's tables.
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

**0. Land the two open signing PRs.** [mdong1909/graffiti#139](https://github.com/mdong1909/graffiti/pull/139) rebuilds the signing list. [mdong1909/graffiti#140](https://github.com/mdong1909/graffiti/pull/140) adds drop-anywhere upload. Step 4 deletes that list but keeps their parts: the rules for which action fits each status, the drop zone and the filter buttons.

**1. Mock the merged list in `apps/design`.** One list holding uploads, drafts, waiting and signed files; the Signing tab; upload; and the phone layout. Show two or three ways to surface "waiting for your signature" as A/B/C, with A closest to today's Files list. They are at `/tools/files/merged-notice`, `merged-tabs` and `merged-cards`. The owner picks before step 4. Steps 2 and 3 don't wait for it. Update 0017, 0018 and 0019 to match this plan in the same PR.

**2. Files you can upload.** The `File` and `FileVersion` tables, `files.upload`, and uploading PDFs from the Files page. `POST /api/files/upload` already exists and no screen uses it, so it becomes this route. The filing job writes to the new tables for now. The migration can drop the old tables, since nothing is deployed.
Tests: the stored bytes match the upload, a file that isn't a PDF is refused, someone whose membership ended can't upload, and another estate's file doesn't open.

**3. Put signing on top of files.** Add `EnvelopeItem.fileId`. Every way of adding a PDF to an envelope takes a file or makes one: creating an envelope, adding and replacing PDFs in the editor, and the seeds. Sealing writes the signed version, and the filing job, sweep and cron go. Add "Request signatures" to the file's panel.
Tests: a file gets its signed version once when the step runs twice, a reseal becomes the newest version, a refusal adds none, remote signing adds one, two people requesting signatures on one file at once get one request (Playwright), a sent file can't be replaced, and a discarded draft leaves its file.

**4. One list.** Build the picked design. Move the signing pages under `/files/signing`, and delete the `/esignature` list, `esignature/tool.ts` and the queries only that list used. Point the command menu's search, email links, the landing page and the editor's full-window rule at the new addresses. 34 E2E files mention the old ones, so change their shared helpers first.
Tests: the status of each kind of file, a council member finds and signs what is waiting for them, council members see no send actions, and nobody is given another signer's link.

**5. Delete and trash.** Files that were never sent go to trash for 30 days, then a daily job removes them and their stored objects. Deleting a file that is in a draft request takes it out of the draft first.
Tests: a sent file is refused for every role, a council member can't delete someone else's, a restored file still opens, and the job leaves shared or signed objects alone.

**6. Remove signing's folders.** No screen has used them since the documents list dropped folder navigation, and Files has none by decision. Drop the `Folder` table, `Envelope.folderId`, `envelope.bulkMove` and their types. It can be done any time after step 0.

Then 0019 carries on from its step 4 (searching inside PDFs) and step 5 (AI fills in details). Both now cover uploads as well as signed contracts. Photos and other file types follow.

## Risks

- **Step 3 touches how contracts are created and sealed.** The signing screens, tokens, locks and PDF drawing shouldn't change, so the existing signing E2E suite must pass with only its setup helpers edited.
- **Council members can now add files that agents send.** Signing must make its copy through the same PDF checks uploads go through today, at the moment of the request. A password-protected PDF can be stored, but requesting signatures on it is refused with a clear message.
- **The Files list loads every row at once.** That suits an estate's contracts, not years of uploads. 0019's step 4 moves search to the server. Do that before adding photos.
- **Signing's list can show documents from another estate,** when the team's email address was asked to sign. Files only shows its own estate's, so those are reached from their email. One installation serves one estate, so this shouldn't come up.
- **Security notes.** Steps 2 to 5 change uploads, file serving and deletion, so each updates `SECURITY.md`.

## Not in this plan

- Renaming `Envelope`, or moving `esignature`'s code.
- Folders, sharing rules and council-only files.
- Upload links for contractors.
- Tasks and notifications. The "waiting for you" list should later come from them.
