---
date: 2026-12-26
title: Record who was at the estate each day
status: proposed
---

## Goal

The estate pays for people to be there, and the council can't see whether they were. Attendance records when each person came and left, with as little effort as scanning a poster.

**Done when** a council member can open any day and see who was at the estate and when, and clocking in takes a few seconds on the person's own phone.

## Owner decisions (2026-12-26)

Don't reopen these without the owner.

1. It checks that the people the estate pays for turned up. It isn't for payroll, leave or overtime, which belong to the employer.
2. The agent's on-site staff clock in first, because they have accounts. Guards and cleaners come next.
3. Scanning the poster and a location check are enough proof. No selfies, fingerprints or faces.
4. A clock-in outside the estate is marked, never blocked, because a phone's location can be wrong indoors.
5. Council members see everyone's times, and whether each was at the estate. Only admins see the location itself. People see their own records.
6. It can be built alongside Issues and Maintenance, since it needs neither.

[`0018`](0018_estate-app-architecture.md) already settled two more: records are never edited, so a correction is a new entry with a reason and who made it, and location is taken only at the moment of clocking in, which the screen says.

## How it works

```
scan the poster ──▶ sign in, once ──▶ Clock in / Clock out ──▶ time, and where the phone was
```

- The poster's QR code opens a page with one button. It says Clock in or Clock out, whichever comes next.
- Opening the page records nothing. Only pressing the button does, so a link preview or a reload can't clock anyone in.
- The time is the server's, never the phone's.
- The phone is asked for its location once, on the press. If the person refuses or it can't be found, the clock-in counts and is marked "location not shared".
- With no signal the page says the clock-in wasn't saved. The person asks for a correction. Nothing is kept on the phone to send later, since that would mean trusting the phone's clock.
- Someone who forgets to clock out shows as "didn't clock out". The app never makes up a time.
- An admin can replace the poster's code, which stops the old one.

The poster can be photographed, and a phone's location can be faked. This catches mistakes and ordinary shortcuts, not someone determined to cheat.

### Records

| Table                | Holds                                                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `AttendanceSite`     | The estate's position, how far from it still counts, and the poster's code                                                                                            |
| `AttendancePerson`   | Someone who clocks in, when they agreed to it and to which wording, and when they stopped                                                                             |
| `AttendanceEntry`    | A person, in or out, the time, and whether they were at the estate, outside it or not sharing. A correction also has its reason and author, and the entry it replaces |
| `AttendanceLocation` | An entry's position and how exact the phone said it was, kept apart so it can be deleted sooner                                                                       |

- Every table reaches a `teamId`, and nothing cascades from a person.
- Whether someone was at the estate is worked out once, when they press, allowing for how exact the phone said it was. It isn't worked out again if the estate's position changes.
- Two quick presses make one entry.
- Days are in the estate's timezone. A shift past midnight belongs to the day it started.
- Pairing entries into shifts is one pure function over the entries, and shifts aren't stored.
- Clock-ins aren't events, so they don't fill the feed.

### Pages

- **The day:** who is here now, then everyone's times, with anything marked standing out.
- **The month:** `DayGrid` in `packages/ui/src/tables` already draws people against days. It shows late and absent, which need expected hours, so it gains a plain "came in" state.
- **My attendance:** a person's own entries, and how to ask for a correction.
- **Settings:** who clocks in, the poster to print, and the estate's position, set by standing there and pressing a button.

### Permissions

| Permission          | Allows                                                                 | Who                |
| ------------------- | ---------------------------------------------------------------------- | ------------------ |
| `attendance.clock`  | Clock in and out, and see your own entries                             | Agents on the list |
| `attendance.view`   | See everyone's times, and whether they were at the estate              | Admin, council     |
| `attendance.manage` | See locations, correct entries, print the poster, choose who clocks in | Admin              |

Locations are left out of what the server sends to anyone without `attendance.manage`, not only hidden on the page.

## Privacy

Singapore's [guidelines](<https://pdpc.gov.sg/-/media/files/pdpc/pdf-files/advisory-guidelines/ag-on-selected-topics/advisory-guidelines-on-the-pdpa-for-selected-topics-(revised-may-2024).pdf>) (read on 2026-12-26, paragraphs 6.19 to 6.32) say:

- An employer may collect what is reasonable for managing its employees without asking, but must tell them why.
- **That covers only an organisation's own employees.** The agent's staff work for the managing agent, and guards and cleaners for a contractor, so the estate shouldn't count on it for any of them.
- Personal data can't be kept once it has no business or legal purpose.

So everyone is asked to agree, once, before their first clock-in. The page says what is recorded, why, who sees it and how long it is kept. Have the managing agent or a lawyer check this, and the wording, before anyone uses it.

## Steps

Each is one pull request with its tests, and the app works after every one.

1. **Sketch it** in `apps/design`: clocking in on a phone, the poster, the day, the month, and a correction. The owner picks.
2. **Clocking in.** Tables, permissions, the list of people, agreeing, the poster, the clock-in page, and your own entries. Update `SECURITY.md`. Tests: someone not on the list, someone whose membership ended, an old poster code, two presses at once, no location, a location just outside with a poor reading, another estate's poster, and opening the page recording nothing.
3. **Seeing it.** The day, the month and corrections. Tests: a shift past midnight, a missing clock-out, a correction leaving the original in place, and a council member's answer from the server holding no location.
4. **Deleting old records.** A daily cron. Tests: locations go before entries, and nothing goes early.
5. **Guards and cleaners.** Ask their companies first whether they already have a system, and whether its reports are enough. If not, they need a way in without an account, which `0018` rules out for contractors. That needs the owner's decisions and a plan of its own.

## Assumed, for the owner to check

These came up while writing and weren't asked:

- Locations are deleted after 90 days, and times after two years.
- Only admins correct entries, including their own, and the correction shows who made it.
- Being within 150 metres of the estate's centre counts as being there. Set it for the estate's real size.
- There are no expected hours, so nothing says "late" or "absent".
- Anyone who won't agree doesn't clock in, and the estate settles it with their employer.

## Not in this version

- Rosters, lateness, leave, overtime and pay.
- Following anyone's location during the day.
- Patrol rounds and checkpoints. The equipment stickers in [`0025`](0025_maintenance-feature.md) could be used for them later.
- Reminders to clock out. They fit once there are notifications.
- A shared tablet at the guardhouse.
