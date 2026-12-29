---
date: 2026-12-29
title: Let contractors work on the issues and files they are part of
status: approved by the owner on 2026-12-29. All 5 steps are live. The consultants aren't invited yet
---

## Goal

A vendor's people can sign in, report their work in Issues and upload documents, and see nothing else of the estate. The first are the two consultants managing the repairs and repainting (R&R).

**Done when** both consultants have posted a weekly update with photos and opened an issue from their own accounts, and the tests show that neither can reach an issue, file, name or count that isn't theirs to see.

This reverses "Accounts for residents, vendors or contractors" under Not doing in [`0018`](0018_estate-app-architecture.md), for vendors only. It is the plan that [`0029`](0029_vendors-feature.md) asked for under Later.

## The rule

> A vendor's people see an **issue** if one of them opened it, or someone shared it with their vendor. They see a **file** if one of them uploaded it, or it is on an issue they can see.

This holds while the vendor has access. [Ending it](#ending-access-and-hiring-them-again) stops the sharing of every issue, the ones they opened too.

Everything else in the estate is hidden, and the app doesn't say that it exists.

## Owner decisions

Settled with the owner on 2026-12-29. Don't reopen these without them.

1. Each person has an account of their own, by invitation.
2. People of one vendor see the same things, each other's uploads included.
3. All agents and council members see what contractors add, straight away.
4. Contractors can't delete files. They upload PDFs and photos only.
5. There is no project page and no new kind of record. (Changed by [`0037`](0037_projects.md), which adds projects.) A long-running issue holds the weekly or daily updates.
6. Sharing an issue shows its whole history and its files.
7. Any agent or council member can share an issue with a vendor.
8. Anyone who can see an issue can change its status, contractors included, so they can mark it done.
9. When the job ends, one action ends the access of all the vendor's people. Their issues, comments and files stay, and open issues they own go to whoever gets new ones.
10. Issues can link to each other by number, in the first version.
11. Contractors don't get Tenders. The R&R tender is already over.
12. Every contractor belongs to one vendor in Vendors. There are no contractors without one.

## How the R&R job would use it

| What                | Where                                                                           |
| ------------------- | ------------------------------------------------------------------------------- |
| Weekly update       | One issue, "R&R weekly updates", owned by a consultant. Each week is a comment  |
| Site inspection     | A comment there with photos, or an issue of its own that holds every inspection |
| Something to fix    | A small new issue. The weekly update mentions it as `#42`                       |
| A document for them | Attached to an issue shared with them                                           |
| A private matter    | An issue that isn't shared. There are no private comments on a shared one       |

An issue without an update for 7 days already goes quiet and tells its owner, so the weekly issue needs no reminder of its own. Two limits: it rings the bell and sends no email, and anyone's comment restarts the 7 days.

## What contractors get

| They can                                            | They can't                                                             |
| --------------------------------------------------- | ---------------------------------------------------------------------- |
| Open issues, comment, attach files, follow          | See other issues, or share one with another vendor                     |
| Change the status of an issue they can see          | Change its owner, due date, tags or vendors                            |
| Edit and delete their own comments, as everyone can | Read deleted or earlier comments                                       |
| Upload to Files, and open what the rule allows      | Rename, tag, delete or send a file for signing                         |
| Tag people who are on the issue                     | See the member list, or anyone's email address or phone number         |
| Search their own issues and files                   | Open any other tool, such as Home or Tenders, or the estate's settings |

They sign in to Issues. An issue they open goes to whoever gets new ones, as today, and an agent or council member can give a shared issue to one of them.

## How it works

### Records

| Table                | Change                                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `EstateMember`       | A third role, `CONTRACTOR`, and `vendorId`                                                                                          |
| `EstateMemberInvite` | The same `vendorId`                                                                                                                 |
| `IssueVendor`        | `sharedAt`, `sharedById` and `unsharedAt`. Without a share, or once it has ended, the vendor is named on the issue but can't see it |
| `File`               | The vendor whose person uploaded it. Null for the estate's own uploads                                                              |
| `IssueReference`     | New: the issue that mentions, the issue mentioned, and the comment it is in, if any                                                 |

- The database checks that a contractor has a vendor, that nobody else does, and that a contractor is never an admin.
- **Naming a vendor doesn't share the issue.** Vendors are already named on issues where the estate discusses them, so sharing is a separate action and no existing issue becomes visible.
- An issue a contractor opens is shared with their vendor in the same transaction.
- **What they add belongs to the vendor, not the person.** A file keeps the vendor its uploader worked for at that moment, apart from the vendor it is tagged with, which anyone can change. So someone who moves to another company takes no access with them.
- **Merging vendors is refused while either has people with access**, or one merge could show a company another's issues.

### Permissions

Contractors get new permissions, such as `issues.viewShared`, and none of the existing ones. `files.view` means every file, so giving it to them and filtering afterwards would leak wherever a filter was forgotten. This way every existing check refuses them until someone lets them in on purpose.

One function for issues and one for files say which records a person can see. Lists, single reads, file and picture downloads, search, notifications and changes all use them.

### What a shared issue still hides

- Linked tenders, bids and signing progress, in the timeline and in the "latest news" line of the list. The time of the last update leaves them out too.
- Other vendors named on it.
- The title of a `#42` they can't see: it stays plain text. "Mentioned in" lists only issues they can see.

### Ways round the rule to close

Each of these needs a test.

| Way round                                                  | What stops it                                                |
| ---------------------------------------------------------- | ------------------------------------------------------------ |
| Attaching any file by its id to an issue of their own      | They can only attach files their own vendor uploaded         |
| Uploading a file to learn if the estate has a copy         | The "already there" warning only looks at files they can see |
| Guessing the id of a file version or picture               | The download route checks the file, not only the membership  |
| Tagging someone, or being tagged, to reveal names or text  | Tags reach only people who can see the issue                 |
| An old notification after an issue is no longer shared     | The bell checks the issue again when it is read              |
| AI drafts, which read every open issue                     | Not offered to contractors, and refused by the server        |
| Reads any signed-in person may make (`own` in `policy.ts`) | Go through each one and test it as a contractor              |
| A link to an issue or file they can't see                  | The same "not found" as one that doesn't exist               |

### On screen

- **Sharing.** An issue has "Share with a vendor". It lists the files and says how many comments they will see, then asks to confirm.
- **While shared**, the issue says "ABC Consultants can see this" by the comment box, on Home as well, and wherever a file is attached.
- **Stop sharing** hides the issue and its files at once, except files they uploaded. If one of them owns it, it goes to whoever gets new ones. An issue the vendor opened stays shared until its access ends.
- **A vendor's page** lists its people with access, with Invite and End access. Inviting starts from its contacts. Only admins do either, as with other members.

### The feed

- **Contractors have no feed.** ([`0037`](0037_projects.md) gives them one.) It mixes every tool's news, and shows who reacted and commented. Their issues list, with what is unread first, and the bell tell them what changed.
- **Staff see what contractors do on Home**, as they see each other's work, with the vendor's name beside the person's.
- **A comment on an issue's post is a comment on the issue**, so the vendor reads it. The comment box on Home says "ABC Consultants can see this" too.
- Reactions, and comments on posts about anything but an issue, stay with staff. That includes a comment on a post about a file the vendor uploaded.

## Ending access, and hiring them again

Approved by the owner on 2026-12-29.

**When the job ends,** End access signs out all the vendor's people and stops sharing every issue with the vendor, the ones they opened included. The app remembers which were shared. An archived vendor can't have people with access, so archiving one ends it too.

**When they are hired again,** an admin invites the people who will work on the new job. Those who had an account get it back, and nobody else returns by default.

| From the earlier job     | On return                                                               |
| ------------------------ | ----------------------------------------------------------------------- |
| Files they uploaded      | Visible again to everyone the vendor has there, new people included     |
| Issues they were part of | Hidden until someone shares them again                                  |
| Files on those issues    | Hidden until the issue is shared again, unless the vendor uploaded them |

Issues don't come back by themselves because staff may have written on them after the vendor left, thinking nobody outside could read it. When access is given back, the app lists the issues that were shared before and says how many comments each has gained since. Someone picks which to share, and none are picked at first.

A new job gets new issues, such as another weekly updates issue, so most old ones never need sharing again.

Tests: a comment written after access ended stays hidden after a return, someone who moves to another vendor sees nothing of the first, and a new person at the vendor sees its earlier uploads.

## Steps

Each is one pull request with its tests. **Merging deploys, so inviting comes last:** nobody can be a contractor in production until everything before it is live.

1. **Role and rule.** The tables, permissions and the two functions, used by every read and change of issues and files. Tests run as a contractor against every fate type, mutation and route, and fail when a new one is added without saying what contractors get.
2. **Sharing.** Share and stop sharing, the notices, notifications and tags.
3. **What a contractor sees.** Navigation, Issues, Files and search with only what they can use, on a phone first, since they will be on site.
4. **Links between issues.** `#42` in descriptions and comments, picked by number or title, and "Mentioned in". A mention isn't an update of the other issue and notifies nobody.
5. **Inviting and ending access.** Merges are already refused from step 1. Update `SECURITY.md`, `ARCHITECTURE.md` and the plans this changes.

Before the real invitations, try it on a local copy as a contractor, and check that production email reaches their addresses. It reached only verified ones when [`0024`](0024_issues-feature.md) was written.

## Assumed, for the owner to check

- "Anyone can add a vendor to an issue" means agents and council members, not contractors.
- Contractors don't change owners, due dates, tags, titles or descriptions. Of an issue they change only its status.
- Contractors attach only their own vendor's files. One of the estate's files that they see on one issue can't go on another, where it would stay with them after sharing stops, or reach another vendor.
- Contractors can't take a file off an issue, their own included. Staff can.
- Contractors can upload a revised file, but as a new file. Files has no way to add a version to an existing one today, except while preparing it for signing.
- Contractors are not asked to sign through their account. They keep signing from the emailed link.

## Later

- The unmerged People tool (`claude/people-tool`) shows what each person did. Whichever lands second has to keep it from contractors.
- Email for updates and quiet issues.
- A project label that shares its issues by itself, if sharing them one at a time becomes a chore. It would use the same rule.
- New versions of a file in Files.
