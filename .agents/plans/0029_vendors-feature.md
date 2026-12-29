---
date: 2026-12-27
title: Keep each vendor's history in one place
status: building
---

## Goal

Before the estate hires a company again, someone should be able to open it and see everything there is: its contracts, the tenders it was asked to bid for, the issues it was involved in, the equipment it looks after, and every document.

**Done when** a council member can open a vendor and answer "have we used them, for what, and how did it go?" without searching Files, Tenders and Issues one by one.

## Owner decisions

Settled with the owner on 2026-12-27. Don't reopen these without them.

1. The page is for deciding whether to use a vendor again, and it connects every related document.
2. One list holds every vendor, those who only bid or declined too. Nothing marks who "worked for us".
3. A vendor is one company, by its UEN when that is known. The UEN is optional.
4. The app suggests vendors that may be the same, and a person merges them. It never merges by itself.
5. Vendors is a tool of its own, at `/vendors`. Vendors were part of Files before.
6. Council members and agents can see and change vendors. Only admins merge them.
7. Work from before Graffiti counts by uploading its documents. There is no form for typing in history.
8. Inviting a company to a tender picks a vendor or makes one, and adds the email to its contacts.
9. An issue can name the vendors involved. It isn't worked out from a contract or equipment, which could blame the wrong company.
10. The page opens with contacts, contracts and open issues, then one dated history to filter.
11. A vendor's documents are the files tagged with it. Files on its issues and equipment stay there, one press away.
12. A vendor can be in several of the estate's categories, the same ones files use.
13. Files, Equipment, Issues and Tenders share one field: pick a vendor or type a new one.
14. A merge can't be undone. It says first what will move, and the old name still finds the vendor. Two with different UENs can't be merged.
15. A vendor with any history can't be deleted. Archiving one is off the screens since 2026-12-29, while the owner decides whether to have it. The server can still do it, and one already archived can be put back.
16. A UEN from a bid is only suggested, and only once the tender has closed.
17. Home shows vendors added in Vendors, merged and archived. Nobody is notified. One made by an invite or a file isn't posted.
18. Vendors has no search of its own. The header’s search finds them, by name, UEN, earlier name, category or contact.
19. The list is tiles with only a logo and a name. One that may be listed twice says “Duplicate?”.
20. A vendor's page has its contacts in the side column, what's open first, then its history by year. This replaces 10. Edit is its only button: archiving, deleting and merging by hand are at the foot of the edit panel.
21. A logo comes from the website in a contact's email address, and we keep our own copy. Shared addresses such as Gmail are skipped, and no lookup service is told who the vendors are. Someone can upload another or remove it, and then nothing looks again.

## How it works

- **Contracts have no dates.** Files stopped keeping when a contract starts and ends on 2026-12-26, so the page says how signing stands and can't say which contracts are active. An old contract is dated by its upload.
- **A tender says invited, declined, bid or no bid.** The app doesn't record who won, so the page doesn't guess.
- **Names are matched without regard to case**, against each vendor's name and its earlier ones. A renamed vendor keeps its old name too.
- **Suggestions** compare names without words such as "Pte Ltd", and contacts' emails. Two vendors with different UENs are never suggested.
- **A new read of a bid still goes through `is-closed.server.ts`.** Before the deadline this page says only what Tenders does.

### Records

| Table            | Holds                                                           |
| ---------------- | --------------------------------------------------------------- |
| `Vendor`         | Name, UEN, and when and by whom it was archived                 |
| `VendorAlias`    | A name it had before, from a rename or a merge                  |
| `VendorContact`  | Someone to reach there: name, role, email, phone. One is enough |
| `VendorCategory` | A vendor and one of the estate's categories                     |
| `IssueVendor`    | An issue and a vendor involved (owned by `issues`)              |
| `TenderInvite`   | Gains `vendorId`. Its name and email stay as they were sent     |

The migration gives every earlier invite its vendor by name, making the ones that are missing, and adds their emails as contacts. Similar names are then suggested like any others.

### With the other tools

`files`, `equipment`, `tenders` and `issues` call `vendors` to find or make one by name. Only a vendor's history reads the other way, through `find-vendor-history.server.ts`.

### Permissions

| Permission       | Allows                               | Who                    |
| ---------------- | ------------------------------------ | ---------------------- |
| `vendors.view`   | See vendors and their history        | Admin, agents, council |
| `vendors.update` | Add, change, archive and delete them | Admin, agents, council |
| `vendors.merge`  | Merge two                            | Admin                  |

## Later

- **Tender awards and voting.** Then a tender can say who won, or that nobody did and why.
- **Dated, signed notes about a vendor.** No star ratings. Never shown to vendors.
- **Servicing visits**, once steps 3 and 4 of [`0025`](0025_equipment-feature.md) are built: on time, late or missed.
- **Accounts for contractors.** Planned and built in [`0036`](0036_contractor-access.md), starting from a vendor’s contacts.

## Assumed, for the owner to check

- A file has one vendor.
- A suggestion can't be dismissed. It goes when the two are merged or one gets a different UEN.
- Editing a vendor covers archiving it, and deleting one that nothing links to.
