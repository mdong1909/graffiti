---
date: 2026-12-23
title: File signed contracts in a searchable Files tool
status: approved, steps 1 to 4 are done
---

> [`0021_merge-files-and-esignature.md`](0021_merge-files-and-esignature.md) merges signing into Files. It replaces decisions 1 and 2, widens decision 3 to anything ever sent, and replaces "Filing" and "Records" below. Steps 4 to 6 still stand and come after it, covering uploads too.
>
> On 2026-12-25 the owner narrowed the AI to one job: Clef-flash picks each file's categories. Areas of work became those categories, one list. This changes decisions 5, 6, 9, 13 and 14 and step 5, and replaces "Reading". Descriptions and dates are typed by hand for now.
>
> On 2026-12-26 the owner dropped contract dates, "Mark ended" and the Ongoing and Ended statuses, with what was saved of them. Decisions 8 to 10 and everything below about dates or a contract's status no longer hold: a file only shows how its request for signatures stands, or that it's signed.

## Goal

Signed contracts need a home where they are easy to find. When the last person signs, the contract files itself in a new tool, `files`, which sorts it, reads its dates and lets anyone search for it. The estate has no shared document storage today, so there is nothing to import.

This first version holds only contracts signed in the app. It is built so that uploads, other file types and photos can follow. The whole app's design is in [`0018_estate-app-architecture.md`](0018_estate-app-architecture.md).

**Done when** a contract signed on the deployed copy appears in Files without anyone filing it, a council member finds it by a word inside the PDF, and it is listed as ongoing until its end date.

## Owner decisions (2026-12-23)

Don't reopen these without the owner.

**What it holds**

1. Only contracts signed in the app. They file themselves when signing completes, and unfinished ones stay in `esignature`.
2. Everything filed counts as a contract for now. Other signed documents may come later.
3. Filed contracts are locked: nobody can delete them.

**Finding things**

4. No folders. The screen is a list like Google Drive's list view.
5. Each file has a vendor, categories and a date. There is no year tag. (Changed 2026-12-25: categories and areas of work are the same thing, and a file can have several.)
6. Categories to start with: finance, meeting, cleaning, security, lifts, landscaping, pest control, plumbing and electrical, fire safety, building repairs, insurance, managing agent. A file that fits none is uncategorized, so there is no "other".
7. Each contract has a description, so a generic file name can still be found.

**Ongoing contracts**

8. A contract is ongoing from its start date to its end date. With no end date, it stays ongoing until someone marks it ended. Any contract can be marked ended early.
9. People type the dates for now. When the AI reads them from the PDF later, they show as "not confirmed" until a person checks them.
10. Agents and the admin confirm dates and mark contracts ended. Council members see both but can't change them.

**AI**

11. It never holds up filing. Confident tags are applied, and unsure ones are marked for a person to check in the contract's details.
12. It never overwrites a person's correction.
13. Clef-flash picks the categories, and no other model runs for now (changed 2026-12-25, from Clef 2). Models run on Cloudflare, and nothing is sent to Google. The Gemini detection in `esignature` stays as it is and isn't reused here.
14. People create the categories. The AI only picks from them, and a file can have several or none (changed 2026-12-25, from the AI suggesting new areas and vendors).

**Access and order**

15. Everyone in the estate sees everything. Sharing rules such as council-only may come later.
16. It is built straight after `esignature`, before events, notifications and tasks.
17. The tool is called Files. It was planned as Documents, which clashed with signing's own "All documents" list and `Document*` tables.

## The screen

`/files` is a table: name, vendor, area of work, signed date, end date and status. Clicking a row opens the PDF.

- One search box covers everything: the name, vendor, area, status, dates, description and the words in the PDF. Every word typed has to match, in any order.
- There are no filters, no list of contracts to check, and no actions column. The list sorts by any column, so sorting by end date shows what ends next.
- A row opens its PDF in a panel beside the list, with its details, Edit and Mark ended on a second tab, and a button for full screen. A click outside closes the panel, and a click on another row shows that one instead.
- A contract's details show its description, its dates with "not confirmed" where that applies, and a link back to its signing history.
- On a phone the row keeps the name, vendor and status.

It uses `DataTable` and the existing cells in `packages/ui/src/tables`.

## How it works

```
last signature ──▶ PDF sealed ──▶ copied into Files ──────▶ categorized in the background
                                  listed at once, by         categories,
                                  name and signer            search text
```

### Filing

- Sealing ends in two places in `seal-document.handler.server.ts`: the usual path, and `finalize-tsp` for remote signing. Both must file. A refused contract is sealed too, and must not be filed.
- `esignature` starts its own filing job after sealing. The job copies the sealed PDFs to new R2 keys and calls a `files` function. `files` never reads signing's tables, as `0018` requires.
- **An envelope can hold several PDFs.** One envelope becomes one entry with one or more files.
- Filing the same envelope twice changes nothing, enforced by a unique index on where the entry came from. Jobs can run twice.
- An hourly sweep files any completed contract that has no entry. It also covers contracts completed before this ships.
- The filed copy is separate, so deleting the original in `esignature` leaves it in place.

### Records

| Table               | Holds                                                                                                                                             |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FiledDocument`     | Name, description, vendor, area, signed date, start and end dates, who confirmed them and when, when it was ended and by whom, where it came from |
| `FiledDocumentFile` | R2 key, title, order, the text read from it                                                                                                       |
| `WorkArea`          | Name, and whether it is suggested or approved                                                                                                     |
| `Vendor`            | Name, and whether it is suggested or approved. Tenders adds contacts later                                                                        |

- Every table has `teamId`. None of them cascade from a person or an envelope.
- Each value the AI can fill records whether the AI or a person set it. The reading job writes only to values no person has set, in the same `UPDATE`, so an edit made while it runs is kept.
- Status is worked out from the dates and never stored. One pure function takes the dates and `now`, in the estate's timezone.
- The vendor starts as the signer who has no account. With none or several, a person is asked to check it.

### Categories

Categories replace areas of work. A file can have several: a cleaner's invoice can be both Finance and Cleaning.

`WorkArea` becomes the category table and gains a description, and its "other" row goes. A table between files and categories replaces `areaId` and `areaSetBy` on `File`, keeping what people have already set. The old table and columns stayed in the database, unused, until a later PR dropped them. "Area" becomes "Categories" wherever the app shows or searches it.

```
upload ──▶ listed at once ──▶ Clef-flash, in a job ──▶ categories
                                                   └──▶ none fits: uncategorized
```

1. **A category is a name and a short description.** Clef-flash decides from the description, so the form asks for one and says what it is for. "Finance: monthly financial statements with any bank statements and ledgers attached, payment listings with their invoices, budgets and audits."
2. **The browser takes a sample while uploading,** as it draws the preview: the first 300 characters of each page, with less from each when there are too many pages to fit. A PDF with under 500 characters of text, such as a scan, sends pictures of its first four pages too. The sample is stored with the version, so a file can be checked again without opening it.
3. **One request per file.** Clef-flash gets the sample and one yes/no question for each category, about the file as a whole. Asked page by page, a set of accounts would split into bank statements and ledgers.
4. **The score decides.** A high one applies the category, a middling one is marked for a person to check, and with nothing high the file is uncategorized. It is applied from 0.75 and marked from 0.4, which come from the four files below and need more files to confirm.
5. **A new or reworded category checks the uncategorized files again.** This is how R&R (repairs and repainting) starts: its first file matches nothing, someone creates the category, and later files match it.

- Only admins and agents change categories, both the list and the ones on a file (owner, 2026-12-25). Council members see them. Today they can set a file's area, so step 5 takes that away.
- Each category on a file records whether the AI or a person set it. A category a person added or removed is never changed by a later run.
- If the job fails, the file is still listed, as uncategorized. Its details say what the AI chose, that nothing fits, or that it couldn't check.
- A file's text comes from outside the estate, so it is only ever data. Clef-flash can't write text or call tools: its answers are only scores.

Tried on 2026-12-25 with four of the estate's PDFs and three categories, without their file names:

| File                         | Right category | Its score | Next highest |
| ---------------------------- | -------------- | --------- | ------------ |
| Monthly accounts, 87 pages   | Finance        | 0.94      | 0.02         |
| Payment listing, 126 scans   | Finance        | 0.88      | 0.29         |
| Council minutes, 7 pages     | Meeting        | 0.95      | 0.23         |
| Tender evaluation, 186 pages | R&R            | 0.92      | 0.09         |

Without R&R, the tender evaluation scored at most 0.06 for the other two. With the ten areas of work added, each described in one line, the right category still came first for all four (0.86 to 0.95). The only other score above 0.31 was the tender evaluation's 0.70 for building repairs, so categories that overlap need descriptions that say which files belong where. Each request took 1 to 2.6 seconds from a laptop, and all four cost about $0.0008.

With the final twelve descriptions, building repairs dropped to 0.15 for the tender evaluation, and no wrong category passed 0.31. Uploaded through the app, the accounts and minutes were categorized 1 to 4 seconds after they were chosen. The payment listing, whose pages are pictures, scored about 0.8, the lowest of the right ones. The tender evaluation is 61 MB, over the 50 MB an upload may be. Since then a PDF's pictures are made smaller before it is sent, and the limit is for the result.

- In development the AI is off, so a test or a seed never sends anything. `CATEGORIZE_UPLOADS_IN_DEV=true` in `apps/graffiti/.env` turns it on, with `void cloudflare login`.
- Files added before this have no sample, so nothing categorizes them.

### Search

Postgres full-text search over the name, vendor, categories, description and text, with the name weighted highest. It needs no new service, follows the same access rules as every other query, and works in the test database. Cloudflare AI Search can find things by meaning, but it adds a second copy of the data that lags behind. Add it only if plain search falls short.

Sealing adds certificate and history pages to the end, so index only as many pages as the original had, or every search for a signer's name or "signed" matches everything.

### Permissions

| Permission     | Allows                                                  | Who                    |
| -------------- | ------------------------------------------------------- | ---------------------- |
| `files.view`   | See and open everything                                 | Admin, agents, council |
| `files.tag`    | Fix a name, description or vendor                       | Admin, agents, council |
| `files.manage` | Confirm dates, mark a contract ended, change categories | Admin, agents          |

There is no delete mutation. PDFs are served by a route that checks `files.view` and sends the same private headers as signing's files.

## Steps

Each is one pull request with its tests.

**1. Mock the list in `apps/design`.** With made-up contracts: the list, search, a contract's PDF and details in the side panel, and the phone layout. The owner agrees it before step 3.

**2. File completed contracts.** Tables, migration and starting areas, the three permissions, the filing job from both sealing paths, and the sweep. Tests: filed once when run twice, refused contracts not filed, several PDFs in one entry, and the entry surviving deletion of the original.

**3. Show them.** `tool.ts`, the page, fate types with their rules in `policy.ts`, the PDF route, the side panel, status, and editing by hand. The tool is useful from here, before any AI. Tests: status on the first and last day and with no end date, a council member trying to confirm a date, and someone whose membership has ended opening a PDF.

**4. Search the words inside. Done.** The uploader's browser reads the words, `FileVersion.text` keeps them, and search looks through the newest upload's, so the pages sealing adds are never searched. Files uploaded before it have none, and nor do scans. The Files page still loads every file at once. As planned: text from the PDF and the full-text index. Tests: finds a word in the PDF, and ignores the pages sealing added.

**5. Categories.** Two PRs. The first turns areas of work into categories that admins and agents keep, and shows and corrects a file's. The second has Clef-flash fill them in. Turning areas of work into categories, and the permission to change them, creating and editing a category, the sample taken while uploading, the job, and showing and correcting a file's categories. First try about 20 more real files, with invoices, quotations, contracts and some that belong in two categories, and set the cutoffs from them. The model is passed in as a function, so tests need no network. Tests: a council member can't change a file's categories or the list, a person's change survives a run, a middling score is marked for a person to check, a file that fits nothing is uncategorized and is checked again when a category is added, a failed run leaves the file listed, another estate's categories are never used, and a file containing instructions to the AI.

**6. Try it on the deployed copy.** It needs step 11 of the esignature plan first. Ask the owner before deploying.

## Things to know

- **Scans can be categorized but not searched.** Clef-flash reads pictures of their pages, but a scan has no text for step 4 to index. This is common: all 126 pages of a payment listing and 149 of a tender report's 186 had little or none. Cloudflare's Markdown conversion doesn't document reading scanned pages, and the app draws PDF pages to images only in the browser today. Try this at the start of step 4. If it can't be done simply, a scanned contract says its text couldn't be read, and someone types its dates and description.
- Clef-flash (`@cf/cloudflare/clef-flash`) takes text, up to 4 images (4 MiB each, 8 MiB together) and up to 64 questions per request, but no PDFs. Its context is 24,576 tokens and longer text is cut. The 87-page accounts used 12,693.
- The sample comes from the uploader's browser, so it could differ from the PDF. It only affects the category, which an admin or agent can correct.
- Workers AI has no local version. The dev server calls the owner's Cloudflare account, so the category job must fail quietly without a login.
- `esignature` calls its own list "All documents", which will confuse people beside a tool that keeps finished contracts. Rename those labels to "contracts" in step 3.
- Signing's own `Folder` table stays as it is. Files doesn't take it over.

## Not in this version

Uploads come next: they are what makes this useful for more than contracts, and the owner's first request was that uploading be very easy. After that, in no fixed order:

- Descriptions and dates written by the AI. Gemma 4 26B (`@cf/google/gemma-4-26b-a4b-it`) wrote usable descriptions of the same four files in 2 to 4 seconds each. It needs a time limit and a retry: with a JSON schema alone, 4 of 12 answers ran on or timed out, and asking for one line of JSON as well fixed that in 20 of 20.
- Photos and other file types.
- Trash, kept for 30 days, and new versions of a file. Council members and agents delete only their own uploads, and the admin can delete any file that isn't locked.
- Photos uploaded together stay together and share a note.
- Pages for meetings.
- Upload links for contractors, who have no accounts.
- Council-only files.
- Reminders before a contract ends, once notifications exist.
- Export of everything the estate owns.
- Security video.
