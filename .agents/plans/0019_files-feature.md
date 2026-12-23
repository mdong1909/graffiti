---
date: 2026-12-23
title: File signed contracts in a searchable Files tool
status: approved, steps 1 to 3 are done
---

> [`0021_merge-files-and-esignature.md`](0021_merge-files-and-esignature.md) merges signing into Files. It replaces decisions 1 and 2, widens decision 3 to anything ever sent, and replaces "Filing" and "Records" below. Steps 4 to 6 still stand and come after it, covering uploads too.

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
5. Each contract has a vendor, an area of work and a date. There is no year tag.
6. Areas to start with: cleaning, security, lifts, landscaping, pest control, plumbing and electrical, fire safety, building repairs, insurance, managing agent, other.
7. Each contract has a description, so a generic file name can still be found.

**Ongoing contracts**

8. A contract is ongoing from its start date to its end date. With no end date, it stays ongoing until someone marks it ended. Any contract can be marked ended early.
9. The AI reads the dates from the PDF. They show as "not confirmed" until a person checks them.
10. Agents and the admin confirm dates and mark contracts ended. Council members see both but can't change them.

**AI**

11. It never holds up filing. Confident tags are applied, and unsure ones are marked for a person to check in the contract's details.
12. It never overwrites a person's correction.
13. Clef 2 picks the tags. Models run on Cloudflare, and nothing is sent to Google. The Gemini detection in `esignature` stays as it is and isn't reused here.
14. The AI can suggest a new area or vendor. An agent approves it with one click, and until then the contract uses the closest existing one.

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
last signature ──▶ PDF sealed ──▶ copied into Files ──────▶ read in the background
                                  listed at once, by         dates, description,
                                  name and signer            area, search text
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

### Reading

One background job with four parts. If any part fails, the contract is still listed and marked for a person to check.

1. **Text.** Take it from the PDF. Sealing adds certificate and history pages to the end, so read only as many pages as the original had, or every search for a signer's name or "signed" matches everything.
2. **Area.** Ask Clef 2 to choose from the approved areas. It returns a probability for each, and only picks from a list: it can't write text or pull out a date.
3. **Dates and description.** A text model that Cloudflare hosts returns them as JSON, checked with Zod. An end date before the start date is thrown away.
4. **Suggestions.** When Clef is unsure or picks "other", the text model may suggest a new area.

A contract's text comes from outside the estate, so it is only ever data. The models get no tools, and their answers can only fill these fields.

### Search

Postgres full-text search over the name, vendor, area, description and text, with the name weighted highest. It needs no new service, follows the same access rules as every other query, and works in the test database. Cloudflare AI Search can find things by meaning, but it adds a second copy of the data that lags behind. Add it only if plain search falls short.

### Permissions

| Permission     | Allows                                                                    | Who                    |
| -------------- | ------------------------------------------------------------------------- | ---------------------- |
| `files.view`   | See and open everything                                                   | Admin, agents, council |
| `files.tag`    | Fix a name, description, vendor or area                                   | Admin, agents, council |
| `files.manage` | Confirm dates, mark a contract ended, approve suggested areas and vendors | Admin, agents          |

There is no delete mutation. PDFs are served by a route that checks `files.view` and sends the same private headers as signing's files.

## Steps

Each is one pull request with its tests.

**1. Mock the list in `apps/design`.** With made-up contracts: the list, search, a contract's PDF and details in the side panel, and the phone layout. The owner agrees it before step 3.

**2. File completed contracts.** Tables, migration and starting areas, the three permissions, the filing job from both sealing paths, and the sweep. Tests: filed once when run twice, refused contracts not filed, several PDFs in one entry, and the entry surviving deletion of the original.

**3. Show them.** `tool.ts`, the page, fate types with their rules in `policy.ts`, the PDF route, the side panel, status, and editing by hand. The tool is useful from here, before any AI. Tests: status on the first and last day and with no end date, a council member trying to confirm a date, and someone whose membership has ended opening a PDF.

**4. Search the words inside.** Text from the PDF and the full-text index. Tests: finds a word in the PDF, and ignores the pages sealing added.

**5. Let the AI fill things in.** Clef 2, the text model, what to check and suggestions. First compare models on about 20 real or realistic contracts, and set how sure Clef must be from that, because its probabilities aren't a guarantee. Models are passed in as functions, so tests need no network. Tests: a person's edit survives a run, an unsure answer is marked for a person to check, bad JSON changes nothing, and a contract containing instructions to the AI.

**6. Try it on the deployed copy.** It needs step 11 of the esignature plan first. Ask the owner before deploying.

## Things to know

- **Scanned contracts are the main risk.** A scan has no text to take. Cloudflare's Markdown conversion doesn't document reading scanned pages, and the app draws PDF pages to images only in the browser today. Try this at the start of step 4. If it can't be done simply, a scanned contract says its text couldn't be read, and someone types its dates and description.
- Clef 2 (`@cf/cloudflare/clef-2`) takes text and up to 32 images per request, but no PDFs. Its context is 65,536 tokens and longer text is cut, so send it the first pages rather than a whole long contract.
- Workers AI has no local version. The dev server calls the owner's Cloudflare account, so the reading job must fail quietly without a login.
- `esignature` calls its own list "All documents", which will confuse people beside a tool that keeps finished contracts. Rename those labels to "contracts" in step 3.
- Signing's own `Folder` table stays as it is. Files doesn't take it over.

## Not in this version

Uploads come next: they are what makes this useful for more than contracts, and the owner's first request was that uploading be very easy. After that, in no fixed order:

- Agendas, minutes, quotations, invoices, reports, letters, certificates and photos. Clef then picks the type as well.
- Trash, kept for 30 days, and new versions of a file. Council members and agents delete only their own uploads, and the admin can delete any file that isn't locked.
- Photos uploaded together stay together and share a note.
- Pages for meetings.
- Upload links for contractors, who have no accounts.
- Council-only files.
- Reminders before a contract ends, once notifications exist.
- Export of everything the estate owns.
- Security video.
