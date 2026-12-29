---
date: 2026-12-22
title: Architecture of the estate app
status: approved, with the questions at the end still open
---

## What this is for

The whole-app plan: what every feature shares, how features connect, and what order to build them in. It stays short on purpose. Each feature gets its own plan for its screens and details, starting with [`0017_esignature-feature.md`](0017_esignature-feature.md) and [`0019_files-feature.md`](0019_files-feature.md). The owner's decisions are listed there and hold here too.

`ARCHITECTURE.md` describes the code as it is now. This describes where it is going.

## The app in one picture

One installation serves one estate. People sign in once and see one app, made of tools.

```
             Tenders ───────────────▶ Files                      Attendance
          bids and votes       uploads, signing,                  clock-ins
                │                  contracts                          │
                └───────────────────────────┬─────────────────────────┘
                                            ▼
                       what happened (events)  +  what is waiting on whom
                                            ▼
                       Notifications      Tasks      Feed      Emails
                                            ▲
                       Estate, people, roles, permissions, files, jobs
```

Two rules hold it together:

1. **A tool owns its records.** Other tools read or change them only by calling that tool's functions, never its tables.
2. **Tools report, and shared parts listen.** A tool says what happened and what is waiting on someone. Tasks, notifications, the feed and emails are built from those reports, so a new tool appears in all of them without changing them.

## Shared parts

### Estate and people

| Record     | Today              | Becomes                                                                                                                        |
| ---------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Estate     | `Team`             | One row for each installation, set up by a command. Name, address, timezone (`Asia/Singapore`), the managing agent firm's name |
| Account    | Better Auth `user` | Unchanged                                                                                                                      |
| Membership | `TeamMember`       | A person's role (admin, agent or council), when it started, and when it ended                                                  |
| Invite     | `TeamMemberInvite` | Email and role; the only way to get an account                                                                                 |
| Vendor     | nothing            | A company, with no account. The vendors tool owns it; files, equipment, issues and tenders link to it by its id                |

- **People leave; they are never deleted.** Ending a membership switches the account off and keeps the row. That covers an employee leaving, a council term ending and a change of managing agent.
- **The estate must not belong to a person.** Today `Team.ownerUserId` cascades, and `deleteUser` tears down every team the user owns. People can also delete their own account from settings. With one estate, the owner doing either would delete all of its records. Closing this is part of step 5 of the esignature plan.
- **`teamId` stays on every record**, so several estates could share a database later without a redesign.
- **A change of managing agent** is: end the old agents' memberships, move their open work to the admin, change the firm's name, invite the new ones. No data moves.

### Permissions

One file, `src/server/fate/policy.ts`, says which role may see and change each type. Tools check a named permission such as `esignature.send` or `tenders.vote`, never a role name. Council members see everything for now, and because each rule is in one place, narrowing that later is one edit.

### Events: what happened

One append-only table, following gravity's event log. Each tool declares its kinds in `events.ts`: the data each holds, how it reads as a sentence, who is notified and who is emailed.

| Column                               | Holds                                                                                                     |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `kind`                               | `esignature.signed`, `tenders.closed`: the tool first                                                     |
| `actorId`, `actorName`, `actorEmail` | Who did it, copied when written so the name survives. Empty for the app itself; vendors have no `actorId` |
| `thingType`, `thingId`               | What it was done to                                                                                       |
| `data`                               | What the sentence needs, such as the contract's title at that moment                                      |
| `teamId`, `createdAt`                | Where and when                                                                                            |

- An event is written in the same transaction as the change, so there is never one without the other.
- The database refuses edits and deletes.
- **`DocumentAuditLog` stays separate.** It is the signing evidence printed into the PDF, with addresses and field-level detail. Signing writes both in one transaction: the full entry there, and an event only for what people care about (sent, signed, refused, completed, cancelled, signer replaced).

### Tasks and notifications

They look alike but come from different places.

|                | Tasks                                       | Notifications                                 |
| -------------- | ------------------------------------------- | --------------------------------------------- |
| Answers        | What must I do?                             | What happened?                                |
| Built from     | Each tool's list of what is waiting on whom | Events                                        |
| Goes away when | The real action is done                     | You've seen it                                |
| Example        | "Sign the housekeeping contract"            | "The vendor signed the housekeeping contract" |

**Tasks are worked out, not stored.** Each tool has a `waiting.server.ts` that answers "what is waiting on whom", from its own records:

```ts
type WaitingItem = {
  id: string;
  ask: string; // "Sign"
  thing: { type: string; id: string; title: string };
  personId: number;
  href: string;
  since: Date;
  dueAt: Date | null;
};
```

A stored "sign this" task would be a second copy of the contract's state, and the two would drift apart. Worked out this way, it appears when it's your turn, disappears when you sign or the contract is cancelled, and can't be ticked off by hand. Its history is the contract's events.

- Something waiting on a person whose account is off shows in the admin's list, to be given to someone else.
- Tasks people type in themselves are issues, planned in [`0024_issues-feature.md`](0024_issues-feature.md). They're one more source beside the tools.
- Notifications are a row for each person told, with when they read it (`0028_notifications.md`). Who owns something changes, so who to tell is worked out when it happens.
- Email goes out when something starts waiting on you, and when a contract is refused or completed.
- A contract's signer needs a link to their account, since `Recipient` holds only an email today. Step 8 of the esignature plan adds it.

### Files

Files stay in R2, reached only through app routes that check access, as today. Keys are chosen by the server.

- **Files owns every file, from its upload.** A file's versions never change: signing adds the signed PDF as the newest one, and the upload stays as the first.
- **Signing works on its own copy.** `DocumentData` holds the PDF while it's prepared, signed and sealed.
- [`0021_merge-files-and-esignature.md`](0021_merge-files-and-esignature.md) has the details.

### Jobs and email

Unchanged: one Workflow runs every job, and each job lives with its tool. Emails that an event or a waiting item causes are sent by one shared job, not one per tool.

## The tools

| Tool         | Owns                                                                                                                                           | Reads or calls                                                       |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `tasks`      | Nothing at first                                                                                                                               | Every tool's waiting list                                            |
| `vendors`    | Vendors, their other names, contacts and categories; it merges them                                                                            | `files`, `issues`, `equipment` and `tenders`, for a vendor’s history |
| `files`      | Every file and areas of work; signing's requests, signers, fields and evidence                                                                 | Nothing                                                              |
| `attendance` | Clock-ins, clock-outs and corrections                                                                                                          | Nothing                                                              |
| `tenders`    | Tenders, bids, votes and the award                                                                                                             | Files, for bid files and to draft the winner's contract              |
| `issues`     | Issues, their comments, followers and links ([`0024`](0024_issues-feature.md)), and schedules and visits ([`0025`](0025_equipment-feature.md)) | Files, tenders and equipment, to show how the linked ones stand      |
| `equipment`  | What the estate has, and the files about it ([`0025`](0025_equipment-feature.md))                                                              | Files, for contracts and warranties                                  |
| `feed`       | Nothing                                                                                                                                        | Events                                                               |

Notifications aren't a tool: they're a bell on every page, in `src/client` and `src/server`. Calls between tools only go in the direction shown, so there are no loops.

### From tender to filed contract

```
1. The agent opens a tender                    event: everyone notified
2. Vendors submit bids from an emailed link    event for each bid
3. Voting opens                                waiting: each council member, "Vote"
4. The council picks a vendor                  event: awarded
5. The app drafts the contract in Files        waiting: the agent, "Send the contract"
6. The vendor signs, then the council          waiting: each signer, in turn
7. The PDF is sealed as the file's new version event: completed
```

Steps 5 to 7 work without tenders. Until that tool exists, the agent starts at step 5 by uploading the contract.

### Notes for each later plan

- **Files** has no folders: people find things by search. Signing's own `Folder` is removed. Files also needs a way to export everything, since the estate owns its data.
- **Attendance** is planned in [`0026`](0026_attendance-feature.md). Its records are never edited. A correction is a new entry with a reason and who made it. Location is personal data: take it only at the moment of clocking in, and say so on the screen.
- **Tenders** gives outsiders a link that can submit, so it needs the protections signing links have: hard to guess, limited to one tender, expiring and rate-limited. Bids stay sealed until the tender closes, for the agent too.
- **Feed** is one page over events. If it needs its own table, something has gone wrong.

## Build order

|     | What                            | Why here                                                                    |
| --- | ------------------------------- | --------------------------------------------------------------------------- |
| 1   | `esignature`, all 11 steps      | The first real use. Also delivers the estate, people, roles and permissions |
| 2   | `files`, with signing inside it | Contracts are being completed and need a home                               |
| 3   | Events, notifications and tasks | Every later tool plugs into them. Signing and files report first            |
| 4   | `attendance`                    | Depends on nothing but people, so it can move earlier                       |
| 5   | `tenders`                       | Needs files, tasks and signing                                              |
| 6   | `feed`                          | Needs enough events to be worth reading                                     |

Events come after signing and files rather than before, so neither is held up. Contracts signed before then can be given events from `DocumentAuditLog`, so no history is lost.

## Not doing

- Several estates in one installation, or a view across a firm's estates.
- Accounts for residents, or for vendors. The exception is contractors, who work on the issues and files they are part of ([`0036`](0036_contractor-access.md)).
- Live updates. Pages refresh as they do today until a tool needs more.
- A general workflow builder. The path above is written in code.
- Boards, sprints or custom fields in tasks.

## Questions for the owner

None of these block `esignature`. Each has a recommendation to use if there's no other answer.

1. **How does a council vote pass?** Recommended: the admin sets how many votes are needed for each tender, members see each other's votes once voting closes, and anyone with a link to a vendor abstains.
2. **Can the council pick no one?** Recommended: yes. The tender closes without an award and the reason is recorded.
3. **How is a clock-in checked?** Settled on 2026-12-26: a poster to scan and the phone's location at that moment, with entries outside the estate marked rather than blocked ([`0026`](0026_attendance-feature.md)).
4. **Can a contract be deleted once it's sent?** Today the sender can erase one that is still being signed and hide a completed one, and an admin can erase either. Recommended: only drafts can be deleted. A sent contract can be cancelled but stays on record, and a completed one stays for good. The copy filed in Files can't be deleted either way.
5. **How long are records kept?** Recommended: contracts and filed documents always, clock-ins for a set period. Ask the managing agent what the estate is required to keep, and what the rules are for tenders and council votes. This plan hasn't checked the law on either.
