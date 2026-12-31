---
date: 2026-12-26
title: Tell people what happened to what they're involved in
status: built
---

## Goal

Home shows everyone everything that happens on the estate. Nothing says "this one is about you". Notifications are a bell on every page, like Gravity's, with only what involves the person looking.

**Done when** someone who is given an issue, or whose contract is signed, sees a count on the bell within a minute, and it clears once they've looked.

## Owner decisions (2026-12-26)

Don't reopen these without the owner.

1. A bell, without Gravity's Inbox page or its "Your turn" list. The Tasks tool in [`0018`](0018_estate-app-architecture.md) stays a separate, later tool.
2. Only what involves you, and never your own actions.
3. In the app only: no push and no new emails. Emails sent today stay as they are.
4. An open tab checks every minute, in the background too since 2026-12-31 so its title keeps up, and when someone comes back to it. Nothing is read until they're on the tab. No live connection.
5. Opening the bell reads everything in it. What was new stays marked until it closes. Opening an issue, contract or tender reads its own notifications.
6. One row for each thing, with what happened last and "and 4 more", counted as 1.
7. Commenting on an issue follows it.
8. A dot on a tool in the navigation while something unread came from it, never a number. The tab's title starts with the bell's count, "(2) Issues - Graffiti" (added 2026-12-31; it was left out at first).
9. The newest 30 rows from the last 30 days. It starts empty at launch. No settings for each person.
10. Mentions come later, as a feature of their own.

## Who is told

| What happened                                                 | Who                                                                     |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| An issue is given to someone, by a person or because one left | Its new owner                                                           |
| A comment on an issue, or a new status                        | Its owner and followers                                                 |
| An issue goes quiet                                           | Its owner                                                               |
| It's someone's turn to sign                                   | That signer, if they have an account                                    |
| Someone signs a contract, or their time runs out              | Its sender                                                              |
| A contract is refused, cancelled or completed                 | Its sender, and its signers with accounts                               |
| A sealed bid comes in, a vendor declines, or a tender closes  | Whoever opened the tender. Who bid stays secret                         |
| A comment on a post on home                                   | Whoever did what the post shows first, and everyone who commented on it |
| A reaction to a post on home                                  | Whoever did what the post shows first                                   |
| A reaction to a comment on home                               | Whoever wrote the comment                                               |
| Someone joins the estate, or their membership ends            | Admins                                                                  |

Links on an issue, and progress on its linked tenders and contracts, ring nobody.

## How it works

- **One table, `Notification`, with a row for each person told.** [`0018`](0018_estate-app-architecture.md) planned to work notifications out from events and store only when someone last looked. That can't say who owned an issue when something happened to it, and an event of an issue changing hands holds only a name.
- A row is written in the transaction of the change, so there is never one without the other. `recordEvent` asks the tool of the event who to tell (`tell.server.ts`). What isn't an event, such as a reaction, calls `notify` itself.
- A row can be deleted, unlike an event. A deleted comment takes its notifications with it, and so does a reaction that's taken back. A comment's words aren't copied: they're read when the bell is.
- **A tender's closing is written when it opens**, dated at its deadline, and shows once that has passed. The deadline can't move, so no cron is needed.
- What a person may no longer see is left out when the bell is read.
- Reading marks the ids that were shown, so one that came in meanwhile stays new.

## Not doing

- An Inbox, archiving, or marking something unread again.
- Push, email or WhatsApp. They can be sent from the same rows later.
- Settings for which kinds ring.
