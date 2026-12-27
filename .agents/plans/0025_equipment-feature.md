---
date: 2026-12-26
title: Keep the estate's equipment in one place
status: building
---

## Goal

Nobody can say what the estate has, when it was last serviced or where its warranty is. Equipment is the list of it: every fire extinguisher, treadmill and lounge chair, each with its files and the issues about it.

It is a building block, as Files is. **Equipment says what there is, Files keeps the papers, and Issues is where anything happens to it**, regular servicing included ([`0024`](0024_issues-feature.md)). There is no Maintenance tool.

**Done when** a council member can open "Lift 2" and see when it was last serviced, what is open about it and its warranty, and a servicing that didn't happen shows in Issues without anyone looking for it.

## Owner decisions

Don't reopen these without the owner. The ones from 2026-12-26 replace the Maintenance tool planned the day before.

**Equipment (2026-12-26)**

1. The tool is Equipment, at `/equipment`. It has no timeline and no schedules of its own.
2. It includes anything the estate looks after, from fire extinguishers to treadmills to lounge chairs.
3. Things there are several of are grouped together, as one tile.
4. `/equipment` shows tiles like Recent on Gravity's homepage.
5. Equipment is its own building block, beside Files. Servicing is an issue, opened by a schedule, so everything that happens is in Issues.

**Equipment (2026-12-25)**

6. Only a name is required. Model, serial number, location, vendor and notes are optional.
7. The aim is to track every item, down to each fire extinguisher. A tile can start as a number and list its items later.
8. An item is a place, and what is in it can be replaced. "Extinguisher, Block A level 3" stays when its extinguisher changes: the old one keeps its serial number, warranty and history, the new one starts its own, and the servicing carries on.
9. Contracts and warranties are files, linked to the equipment they cover. One contract can cover several items. Files keep no dates since 2026-12-26, so when one ends isn't shown.
10. Start with what has a contract or a legal deadline. Items that need typing in one by one come later.

**Regular servicing, in Issues (2026-12-25)**

11. Anything the estate has to make sure happens on repeat has a schedule: servicing, inspections, licences and insurance. Daily cleaning and guard shifts don't.
12. Each cycle is an issue. Monthly lift servicing is a new issue every month, and the agent confirms the date it was done. Council members can too.
13. One visit is one issue, with a tick for each item it covers. Each ticked item gets the visit in its own history, without anyone writing it there.
14. The issue opens two weeks before it is due, or two months before when it repeats yearly or less often.
15. It needs no weekly update until its due date has passed. Then it goes quiet like any other issue.
16. If it still isn't done when the next one is due, it closes as missed and stays in the history.
17. The next date counts from the schedule, not from the day the vendor came, so one late visit doesn't move the year. For a legal deadline, a person checks the next date against the certificate.
18. Recording a visit takes one tap, and a date if it wasn't today. A service report or a photo can go with it, and "Found a problem" opens a new issue for the same equipment.
19. Servicing issues are in the same list as the others, with a "repeats" mark and a filter to hide them. Problems come above routine servicing.

**QR codes (2026-12-26)**

20. Each item can have a sticker. Scanning it with the phone's own camera opens the item's page, where Record visit and Report a problem come first.
21. The sticker belongs to the place, so it stays when what is there is replaced.
22. Only signed-in council members and agents can open one. Anyone else gets the sign-in page.
23. Stickers can be printed from the equipment list, or blank: stick them on, then scan each one to say what it is.
24. A visit recorded from a scan says so in the history. It is a hint, not proof, and nobody has to scan.
25. They wait until Issues is built.

## How it works

### Tiles and items

- **A tile is one thing or several of the same.** "Pool filter" is one. "Treadmills" is three.
- **Items are the ones that are told apart**, each with a name, a place and a serial number. Treadmills and lifts have them. Lounge chairs are only a number, because nobody asks about the seventh chair.
- What covers a tile covers its items: the lift contract shows on Lift 2. What is about an item shows on its tile too.
- A tile shows an icon, its name, how many there are, where, and how many issues are open, in red when one is overdue.
- Tiles are sorted from A to Z, with a filter by category. The categories are the estate's own list, the ones Files and Vendors use, and the page has no search of its own (owner, 2026-12-27).
- Opening one shows its details, open issues, items, files and past issues. **Its past issues are its history**, so nothing is written twice.
- Something that isn't equipment, such as the building's insurance or its structure, isn't here. Its schedule opens issues that name no equipment.

### Records

| Table               | Tool        | Holds                                                                                                                |
| ------------------- | ----------- | -------------------------------------------------------------------------------------------------------------------- |
| `Equipment`         | `equipment` | A tile: name, icon, how many, location, vendor, model, notes, and when it was retired                                |
| `EquipmentCategory` | `equipment` | A tile and one of the estate's categories                                                                            |
| `EquipmentItem`     | `equipment` | One that is told apart: its tile, name, location, and when it was retired. A single thing has one, which isn't shown |
| `EquipmentUnit`     | `equipment` | What is or was in an item's place: serial number, and the days it was put in and replaced                            |
| `EquipmentFile`     | `equipment` | A file and the tile it covers, the item when it is only about one, and the unit when it is only about that one       |
| `EquipmentTag`      | `equipment` | A sticker's code, the item it is on once someone has said, and when it was stopped                                   |
| `IssueEquipment`    | `issues`    | An issue and the tile it is about, or one of its items                                                               |
| `Schedule`          | `issues`    | Name, how often, the first due date, who owns its issues, whether it is a legal deadline, and when it was ended      |
| `ScheduleEquipment` | `issues`    | A schedule and a tile or item it covers. A schedule can have none                                                    |
| `Visit`             | `issues`    | One cycle: its schedule, its due date, its issue, the day it was done, and whether it was missed                     |
| `VisitEquipment`    | `issues`    | A visit, what it covered and the unit that was there, and whether it was done                                        |

- Every table reaches a `teamId`, and nothing cascades from a person.
- Equipment is retired, never deleted, so its history stays.
- With items, how many there are is how many items aren't retired. The number is only stored for a tile without them.
- "Last serviced" is worked out from visits and never stored.

### Schedules and visits

- Due dates are days in the estate's timezone. They are worked out from the first due date by one pure function, so a schedule due on the 31st goes to the 28th in February and back to the 31st in March.
- A daily cron opens the issues that are near enough and closes the missed ones. A unique index on the schedule and due date means running twice opens nothing twice.
- An issue never opens before the last one was due, so something fortnightly doesn't have two open at once.
- Between the day a new one opens and the day it is due, last month's can still be open and be recorded.
- A visit is done when everything is ticked. With some left, the issue stays open for those, and only those count as missed.
- A schedule that covers a whole tile gives it one tick, which opens to untick single items. 24 extinguishers aren't 24 presses.
- A servicing issue can only be closed by recording the visit, because closing it without a date would leave a hole in the history.
- Correcting a date later is recorded, like any other change.
- When a schedule's owner has left, its issues go to the agent who gets new issues ([`0024`](0024_issues-feature.md)).

### Stickers

- The code is a link to `/e/[code]`, where the code is random. It says nothing about the item and can't be guessed.
- **Settle the app's address before printing any.** Every sticker holds it, so if it changes, the old one has to keep forwarding for as long as the stickers are up.
- Someone signed out signs in and lands on the item, which `returnTo` already does.
- A blank sticker opens a short form: pick an item or name a new one. One already in use can only be moved from the item's page, so scanning it can't change what it is on.
- A code that doesn't exist and one from another estate give the same answer.
- An item can have more than one sticker, so a torn one is replaced without stopping anything. A retired item's sticker still opens its history.
- Opening the page records nothing. "Recorded from the sticker" is saved with the visit, and since anyone could open the link without being there, it never counts as proof.
- Codes are drawn with `uqr`, which the app already uses, on a sheet of labels to print.

### With the other tools

`issues` calls `equipment` and `files`, and `equipment` calls only `files`, which keeps to the directions in [`0018`](0018_estate-app-architecture.md). `equipment` knows nothing about issues: the issues on an equipment page are a component of `issues`, which the page puts there. Only a page may put two tools together.

### Permissions

| Permission         | Allows                             | Who                    |
| ------------------ | ---------------------------------- | ---------------------- |
| `equipment.view`   | See equipment and its files        | Admin, agents, council |
| `equipment.update` | Add, change, replace and retire it | Admin, agents, council |

Schedules and visits come under `issues.view` and `issues.update`.

### Legal deadlines

Checked on 2026-12-25. Someone should confirm them for this estate before they are entered.

- **Lifts:** serviced [as the manufacturer recommends or at least monthly](https://www1.bca.gov.sg/safety-and-standards/lifts-escalators-and-mechanised-car-parking-systems/fixed-installations-legislations/periodic-maintenance-requirements/), whichever is more often, with a yearly inspection and test.
- **Structure:** inspected [every 10 years](https://www1.bca.gov.sg/safety-and-standards/periodic-building-inspections/periodic-structural-inspection/) for residential buildings.
- **Facade:** inspected [every 7 years](https://www1.bca.gov.sg/resources/newsroom/new-regulations-for-periodic-inspection-of-building-fa-ades-to-start-from-1-january-2022/) for buildings over 20 years old and taller than 13 metres.
- **Not confirmed:** the fire certificate, and cleaning water tanks.

The app doesn't know the law. A schedule marked as a legal deadline asks for the next date from the certificate when a visit is recorded, and suggests the one from the schedule.

## Steps

Each is one pull request with its tests, and the app works after every one. Steps 1 and 2 don't need Issues. The rest need steps 2 and 3 of `0024`.

1. **Sketch it** in `apps/design`: the tiles, several of one thing, one of them, and a servicing issue, on desktop and phone. Built. Still to sketch: where a schedule is set up.
2. **Equipment.** Built, in `apps/graffiti/src/tools/equipment`. Tables, permissions, events, the tiles, a tile's and an item's page with files, adding several at once, replacing a unit, and retiring. Tests: a replaced unit keeps its files, a tile's file shows on its items and an item's on no other, another estate's equipment or file can't be linked, and a retired item still opens.
3. **Issues about equipment.** Linking an issue to a tile or an item, and open and past issues on its page. Tests: an issue about the tile shows on each item, and another estate's equipment can't be linked.
4. **Schedules and visits.** Schedules, the daily cron, the servicing issue, recording a visit, missed ones, and the "repeats" mark and filter. Tests: the last day of the month, running the cron twice, a late visit that doesn't move the next date, some items left unticked, a missed visit, a schedule without equipment, no weekly reminder before the due date, and "Found a problem" linking the item.
5. **QR codes.** Stickers to print, named or blank, the page a scan opens, and saying what a blank one is on. Try printed ones first, outdoors and on something curved, to settle their size and material. Tests: a signed-out scan coming back to the item, another estate's sticker, one that was stopped, two people claiming the same blank one, and a visit recorded from a scan.
6. **Let the AI read.** From a contract, suggest the equipment, dates and schedule. From a service report, suggest which items were done and what was found. As in Issues, a person confirms before anything is saved. Try it on real contracts and reports first.

## Assumed, for the owner to check

These came up while writing and weren't asked:

- Schedules are set up in Issues, not on the equipment, so equipment stays a plain list.
- Insurance, licences and the building's structure are repeating issues and files, not equipment.
- With no timeline, a contract or warranty that is about to end shows only as a date on its file. If that isn't enough, renewing it can have a schedule too.
- Whoever adds equipment picks its icon. A photo could replace it once Files takes photos.
- Council members can change equipment and schedules, as they can issues.
- Recording a visit is the only way to finish a servicing issue.
- A schedule can be ended, which stops new issues and keeps its history.
- A servicing that is overdue shows as overdue the next day, and its owner is emailed a week after that.

## Not in this version

- A timeline or calendar of what is coming.
- Accounts for vendors, or letting them record their own visits.
- Costs, spare parts, meter readings and sensors.
- Booking the vendor from the app.
- Residents scanning a sticker to report a problem. It could answer how they raise issues later.
- Inspection checklists, which would open from the same stickers.
- Starting a tender when a contract is about to end.
