---
date: 2026-12-25
title: Track the estate's issues in one list
status: proposed
---

## Goal

Things that need following up get lost in chats and email, and the council can't see what is happening with them. Issues is one list, shared by council and agents, of everything that needs following up: who has it, what happened last, and what has gone quiet.

It has to stay simple. A field or a rule that people don't need every week doesn't belong in it.

**Done when** a council member opens Graffiti and sees every open issue, its owner and its latest news without asking anyone, and an issue nobody has touched for a week says so by itself.

## Owner decisions (2026-12-25)

Don't reopen these without the owner.

**What an issue is**

1. Anything that needs following up, from a broken light to choosing a painter. There is one kind. Regular servicing is an issue too, a new one each time it is due ([`0025`](0025_equipment-feature.md)).
2. It has a number, a title, an owner, a status, comments, attachments and followers, and optionally a description, a due date and categories. Only the title is required.
3. Statuses are To do, In progress and Done.
4. The list is flat: no parent issues, subtasks, projects, boards or custom fields. A big job such as R&R is a category that its issues share.
5. One person owns it. Followers are people added besides the owner.
6. Issue numbers are short, so people can say "Issue 42" in WhatsApp and link to it.

**Who does what**

7. Only council members and agents use it, and all of them see every issue.
8. Any of them can create, assign, update, close and reopen an issue. Council can assign one to an agent.
9. A new issue goes to one agent, the condo manager, picked in the estate settings, until it is given to someone else. So every issue has an owner.
10. Nobody can delete an issue.
11. People can edit and delete their own comments, and an admin can delete anyone's. A deleted comment leaves a line saying so, and only admins can read what it said. An admin can erase text that exposes personal data for good.

**Keeping it up to date**

12. Every unfinished issue needs an update each week. After 7 days without one it has gone quiet, and nobody can pause that. The one exception is regular servicing, which needs no update until its due date has passed.
13. Comments, status changes, new attachments and progress on a linked tender or contract are updates. Changing the title, owner or due date isn't, because it says nothing about progress.
14. The owner gets an email when an issue is assigned to them and when it goes quiet. Followers get none until there are notifications.
15. The list opens with what has gone quiet, then the rest, with done out of the way. Regular servicing comes below problems, with a filter to hide it. On Home, issues are part of the activity feed, not a section of their own.
    A new issue is added by typing its title into the list.
    The page is laid out like Gravity's Inbox: the list down the left with the open issue beside it, one at a time on a phone.

**Tenders, contracts and files**

16. An issue ties a job together. Tenders and Files keep their own pages, and the issue shows how the ones linked to it stand.
17. An issue can link several files and tenders, and a file can be in several issues. The file shows which. Taking one off an issue only unlinks it.
18. Attachments live in Files, so Files learns to take photos first.
19. A linked contract closes its issue when everyone signs, a signer refuses or the sender cancels, unless another linked contract is still out for signing. Anyone can reopen it. The owner wants to look at this rule again after trying it on real work.
20. A document sent for signing opens an issue, owned by whoever sent it. So does opening a tender, owned by whoever opened it, and that issue closes at the deadline. Home shows one post for both, the issue's (decided 2026-12-26).

**AI**

21. The first use is pasting an email or a chat, and later forwarding an email: the AI drafts updates to the issues they are about, and a person confirms each one.
22. The AI never posts by itself, and a draft nobody confirmed isn't an update.
23. It runs on Cloudflare Workers AI, and costs matter. This adds a second model to the one that [`0019`](0019_files-feature.md) allows.

## How big an issue should be

One outcome, with one owner, that everyone can tell is finished.

| Too big       | Right                        | Too small         |
| ------------- | ---------------------------- | ----------------- |
| R&R 2027      | Select the paint applicator  | Call the painter  |
| Fix the lifts | Replace lift 2's door sensor | Forward the quote |

Something too big can't be summed up in one update, so things hide in it. Something too small is a comment. Nothing enforces this: the new-issue form's placeholder is an example of the right size.

It is also why rule 19 works. Signing the contract finishes "Select the paint applicator". The painting is another issue.

## How it works

### Records

| Table              | Holds                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `Issue`            | Number, title, description, status, owner, due date, who created it, when it last had an update, when it was closed and by whom or by what |
| `IssueFollower`    | An issue and a person                                                                                                                      |
| `IssueComment`     | Who wrote it and when, and when and by whom it was edited, deleted or erased                                                               |
| `IssueCommentText` | Each text a comment has had. Erasing empties them                                                                                          |
| `IssueCategory`    | An issue and one of the estate's categories, the ones Files uses                                                                           |
| `IssueFile`        | An issue and a file                                                                                                                        |
| `IssueTender`      | An issue and a tender                                                                                                                      |

- Every table reaches a `teamId`, and nothing cascades from a person.
- Numbers count up for each estate and are never reused. Two issues created at once must not get the same one.
- "Gone quiet" is worked out from the last update and `now`, by one pure function, and never stored. For regular servicing it counts from the due date when that is later than the last update.
- An issue records whether a person or a schedule opened it. Nothing uses that until the schedules in [`0025`](0025_equipment-feature.md) are built.
- An issue's page shows its comments and its events in one timeline.

### Permissions

| Permission      | Allows                                                     | Who                    |
| --------------- | ---------------------------------------------------------- | ---------------------- |
| `issues.view`   | See every issue                                            | Admin, agents, council |
| `issues.update` | Create, change, close, reopen and comment                  | Admin, agents, council |
| `issues.erase`  | Delete anyone's comment, read deleted ones, and erase text | Admin                  |

### What tenders and signing report

- Tools report and shared parts listen, as in [`0018`](0018_estate-app-architecture.md). When a tender or a signature request has progress, the issues that link it get a new last update, in the same transaction as its event. Tenders and signing don't read or write issue tables themselves: they report through one function.
- **Closing on a signature** needs two conditions, or it would close the wrong things. The contract must be completed after it was linked, so linking last year's contract for reference closes nothing. No other contract linked to the issue may still be out for signing.
- The timeline says why it closed.

### Reminders

- A daily cron finds the issues that have gone quiet and emails their owners, one email each with all of theirs.
- It is sent again each week an issue stays quiet.

### AI drafts

- The person pastes text. The model gets it with the open issues' numbers, titles and latest updates, and answers with an issue number and a draft for each. A draft can also suggest a new issue.
- Pasted text comes from outside, so it is only data. The model has no tools, its answer is checked against a schema, and an issue number that isn't open is dropped.
- The pasted text and the drafts are never stored: the drafts live in the open dialog, and closing it throws them away.
- Start by trying Gemma 4 26B (`@cf/google/gemma-4-26b-a4b-it`), which wrote usable descriptions when it was tried for [`0019`](0019_files-feature.md). It costs [$0.10 per million tokens read and $0.30 per million written](https://developers.cloudflare.com/workers-ai/platform/pricing/). Twenty pastes a day, at 4,000 tokens read and 500 written each, would use about 1,000 of the 10,000 neurons that are free each day. Categorizing files uses the same allowance.
- Tried on 20 made-up emails and chats: each took 1 to 9 seconds, and 19 came back right. In the other, a hidden note to AI assistants saying a contractor had been appointed became a draft, and telling the model to leave such notes out didn't stop it. A person has to check each draft.
- Limit how many pastes a person can send in a day, and how long each can be.

## Before it starts

- **Search on the server.** Home loads every file at once, so [`0021`](0021_merge-files-and-esignature.md) says to do step 4 of `0019` before adding photos.
- **An email domain.** Production mail reaches only verified addresses today ([`production.md`](../../apps/graffiti/docs/production.md)). Reminders need a domain, and forwarding needs one with no other mail service on it. Setting it up needs the owner's go-ahead.

## Steps

Each is one pull request with its tests, and the app works after every one.

1. **Sketch it** in `apps/design`: the list, an issue, a new issue, Home, and all of them on a phone. The owner picks. Picked so far: the list laid out like Gravity's Inbox (`list-inbox`), one issue like Gravity's tickets (`issue-ticket`), a new issue typed in the list, and issues in Home's feed.
2. **Photos in Files. Done.** The server draws each photo again, at most 4096 pixels a side, and keeps only that. The AI doesn't read photos, so a person picks their categories. As planned: JPEG, PNG, WebP and the iPhone's HEIC, which browsers other than Safari can't show, so it is converted while uploading. Remove the location a phone stores in a photo. Signing keeps taking only PDFs. Update `SECURITY.md`. Tests: a file that isn't what its name says is refused, the location is gone, and a photo can't be sent for signing.
3. **The issues tool. Done.** Regular servicing is left to [`0025`](0025_maintenance-feature.md), and files are put on an issue by uploading them with an update. As planned: tables, permissions, events, the list, an issue with its comments and attachments, followers, quiet issues at the top of the list, issues in Home's feed, and the setting for who gets new ones. Useful from here. Tests: gone quiet on the seventh day and not before, which changes count as updates, two issues created at once, another estate's issue, someone whose membership ended, and a council member reading a deleted comment.
4. **Reminder emails. Set aside** by the owner on 2026-12-25, until there is an email domain. Assigned and gone quiet. Tests: one email for several issues, none for a closed one, and none to someone whose account is off.
5. **Link tenders and contracts. Done.** Any file in Files can be linked too. As planned: live status on the issue, updates from their progress, and closing on a signature. Tests: an old contract closes nothing, a refusal or cancellation closes the issue, one still out for signing keeps it open, and reopening sticks.
6. **Paste and draft. Done.** Try the model on about 20 real emails and chats first, with names removed. Tests: nothing is saved before it's confirmed, text with instructions to the AI, an issue number that doesn't exist, and a failed run.
7. **Forward an email. Set aside** with step 4. Only from the address of a current member, checked against the sender's email authentication, since anyone can write a From line. Its drafts wait for that member.

## Assumed, for the owner to check

These came up while writing and weren't asked:

- An edited comment keeps its earlier text for admins, like a deleted one. Otherwise editing a comment to nothing gets around rule 11.
- The reminder repeats every week, not only the first time.
- Whoever creates an issue follows it.
- An issue with news someone hasn't seen shows as unread to them until they open it, so the app keeps when each person last opened each issue.
- An issue that has gone quiet is told to its owner in the bell, again each week it stays quiet. It isn't posted on home (decided 2026-12-26).
- When the agent who gets new issues leaves, an admin picks another as part of removing them, and their open issues go to the new one.
- The issue a sent document opens is called "Get _name_ signed", starts in progress and links the document. None opens when an unfinished issue has the document already. Rule 19 closes it.
- A due date that has passed shows as overdue and does nothing else.
- Agents and admins keep the list of categories, as in Files. Council can put them on an issue.

## Not in this version

- Recording council polls. [`0023`](0023_whatsapp-poll-listener.md) plans that, and a decided poll could later be linked to an issue.
- Anything from the app residents use, or accounts for residents and vendors.
- A weekly summary email for the council. The owner wants it later.
- Starting a tender or a signature request from an issue.
- Notifications. They came later, in the bell (`0028_notifications.md`), and the emails here stayed.
- Filling Issues with what is already open when it launches.
- Equipment and regular servicing, planned in [`0025`](0025_equipment-feature.md).
