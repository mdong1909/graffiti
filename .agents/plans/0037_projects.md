---
date: 2026-12-29
title: Group a job's issues in a project that its vendors can see
status: approved by the owner on 2026-12-29. All three steps are built
---

## Goal

Several vendors on one job read each other's updates in one place, without someone sharing each issue by hand. The first job is the repairs and repainting (R&R), with the consultants who manage it and the company that paints.

**Done when** people from both vendors have posted an update in the project and read the other's, and the tests show that neither can reach an issue outside it that isn't theirs to see.

This replaces decision 5 of [`0036`](0036_contractor-access.md), "There is no project page", and its "Contractors have no feed". Updates are still comments on issues, so there's still no new kind of record for them.

## The rule

> A vendor's people see an **issue** if it's in a project their vendor is on, or it's shared with their vendor. An issue one of them opens is always shared with their vendor. They see a **file** if one of them uploaded it, or it is on an issue they can see.

Only the first part is new. Everything else stays hidden, and the app doesn't say that it exists.

## Owner decisions

Settled with the owner on 2026-12-29. Don't reopen these without them.

1. Everyone on a project sees everything in it, the other vendors' updates and files included.
2. A vendor's people can also open an issue that only the estate and their own vendor see.
3. Contractors have a feed too, of only the issues, files and other things they can see.

## How the R&R job would use it

| What                             | Where                                                             |
| -------------------------------- | ----------------------------------------------------------------- |
| Weekly updates                   | An issue in the project. One for everyone, or one for each vendor |
| Something to fix                 | A new issue in the project, which both vendors see straight away  |
| A vendor's concern about another | An issue the vendor opens as "Only the estate"                    |
| The estate's private discussion  | An issue outside the project that isn't shared                    |

## How it works

### Projects

- A project has a name, its vendors and its issues. An issue is in one project or none.
- **A project's page** lists its latest updates, its open and finished issues, and the vendors on it. Staff and the project's vendors can open it. It's reached from Issues, so there is no new tool in the navigation.
- Agents and council members create projects, add and take off vendors, and move issues in and out. Contractors do none of these.
- **A vendor's page** lists the projects it's on, and puts it on another or takes it off. Everyone invited for a vendor sees every issue in its projects, so inviting doesn't ask which.
- Closing a project takes it out of the list to choose from. It hides nothing: ending a vendor's access does that.

### Opening an issue

- **A contractor on a project** picks who sees it. The project is chosen at first, and "Only the estate" is the other choice. Someone on several projects picks which one.
- **"Only the estate"** puts the issue outside every project and shares it with their own vendor. No other vendor sees it, or that it exists.
- **Staff** choose a project or none. None is chosen at first, unless they open it from the project's page.

### Changing who sees it

Each of these says first what will be seen and by whom, and asks to confirm.

| Change                         | What happens                                                                     |
| ------------------------------ | -------------------------------------------------------------------------------- |
| An issue goes into a project   | Its vendors see the whole issue, earlier comments and files included             |
| An issue comes out             | Vendors stop seeing it, except those it's shared with and the one that opened it |
| A vendor is added to a project | They see every issue in it, from before they joined too                          |
| A vendor is taken off          | They stop seeing its issues, except those shared with them or opened by them     |
| A vendor's access ends         | They come off every project, as well as losing every share                       |
| They are hired again           | They're on no project until someone adds them                                    |

An open issue owned by someone who can no longer see it goes to whoever gets new ones, as it does today when sharing stops.

### Knowing who reads it

- **By the comment box**, an issue names every vendor that can see it, such as "ABC Consultants and XYZ Painting can see this". The vendors see this too, which they don't today.
- **Beside a person's name**, vendors see which company the other is from. Today only staff do.
- An issue opened as "Only the estate" says so to the vendor that opened it.

### The feed for vendors

Home shows a contractor the same feed as staff, with only what the rule lets them see. They open the app to it, instead of to Issues.

- **Posts about issues they can see**, with the updates and photos on them, and **posts about files they can see**. Nothing from any other tool.
- **An issue's post leaves out** what a shared issue already hides: its tenders, bids and signing, and vendors who can't see it. A post with nothing left isn't shown.
- **A post about several files** shows and counts only the ones they can see. "5 files" must not tell them of three they can't open.
- **They comment on an issue's post**, which is a comment on the issue, as for staff. They react to a post they can see. Names never show an email address.
- **Comments on a post about a file** stay with staff, as staff wrote them thinking nobody outside reads them. So do the reactions there.
- **What's new is counted** from the posts they can see alone.
- When an issue leaves a project, or access ends, its posts go with it, earlier ones too.

### What stays hidden from vendors

Tenders, bids, signing, email addresses and phone numbers. A vendor that is named on an issue but can't see it isn't shown to the others.

### Records

| Table           | Change                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------- |
| `Project`       | New: its estate, name, who created it and when it was closed                              |
| `ProjectVendor` | New: the project, the vendor, who added it and when it was taken off                      |
| `Issue`         | `projectId`, null when it's in none. The database checks that both are in the same estate |

`isSharedWith` in `visible-issues.server.ts` decides for lists, search, tags, notifications and downloads already. The project is added there, so none of them needs a check of its own.

### Ways round the rule to close

Each of these needs a test.

| Way round                                                       | What stops it                                                  |
| --------------------------------------------------------------- | -------------------------------------------------------------- |
| Opening an issue in a project they aren't on, by its id         | The same "not found" as for one that doesn't exist             |
| `#42` in a project, naming an issue only the estate sees        | It stays plain text for anyone who can't see it, as today      |
| A vendor's file attached to an issue in a project               | Shown to the others while it's there, and hidden when it's not |
| An old notification after a vendor is taken off                 | The bell checks the issue again when it is read                |
| A feed post, or its count, about something they can't see       | The feed asks the same rule for each event, not for each post  |
| Merging two vendors where one is on a project                   | Refused while either has people with access, as today          |
| A comment written after access ended, once they are hired again | They're on no project until someone adds them                  |

## Steps

Each is one pull request with its tests. Merging deploys.

1. **Projects for staff, and who can see an issue.** The tables, the rule, the project's page, moving issues in and out, and adding and taking off vendors. The notice by the comment box and the company names come here too, so that no two vendors share an issue without them.
2. **Projects for vendors.** Their view of the project's page, and choosing who sees an issue they open.
3. **The feed for vendors.** Last, because it shows them the most at once and rests on the rule from step 1.

Update `SECURITY.md`, `0036`, the demo data and the design app in each.

## Assumed, for the owner to check

- An issue is in one project at most.
- A vendor added later sees what was written before it joined.
- An issue opened as "Only the estate" isn't in the project, so the project's page doesn't list it, even for staff.
- Every vendor on a project sees the same. The consultants see no more than the others.

## Later

- Documents of a project that aren't on any issue.
- A summary of a project's week.
