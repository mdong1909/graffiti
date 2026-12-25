---
date: 2026-12-25
title: Keep the estate's equipment and its servicing in one place
status: proposed
---

## Goal

Nobody can say when something was last serviced. The dates are spread across contracts and the agent's memory, and so are the warranties. Maintenance puts them in one place: every piece of equipment, its history, its documents, and what is due next.

It builds on [`0024`](0024_issues-feature.md). **Maintenance knows what is coming, and Issues is where the work gets done.**

**Done when** a council member can open "Lift 2" and see when it was last serviced, what is due next and its warranty, and a servicing that didn't happen shows without anyone looking for it.

## Owner decisions (2026-12-25)

Don't reopen these without the owner.

**Equipment**

1. Each piece of equipment has a page with what is next, its open issues, its history and its files. Things that aren't machines count too, such as the building's structure or its insurance.
2. Only a name is required. Model, serial number, location, vendor and notes are optional.
3. The aim is to track every item, down to each fire extinguisher. Things that are serviced together can start as one entry and be split later.
4. An item is a place, and what is in it can be replaced. "Extinguisher, Block A level 3" stays when its extinguisher changes: the old one keeps its serial number, warranty and history, the new one starts its own, and the servicing carries on.
5. Contracts and warranties are files, linked to the equipment they cover. One contract can cover several items, and its dates are typed once, in Files.
6. Start with what has a contract or a legal deadline. Items that need typing in one by one come later.

**Servicing**

7. Anything the estate has to make sure happens on repeat belongs here: servicing, inspections, licences and insurance. Daily cleaning and guard shifts don't.
8. Each cycle is an issue. Monthly lift servicing is a new issue every month, and the agent confirms the date it was done. Council members can too.
9. One visit is one issue, with a tick for each item it covers. Each ticked item gets the visit in its own history, without anyone writing it there.
10. The issue opens two weeks before it is due, or two months before when it repeats yearly or less often. Later ones only show on the timeline, as planned.
11. It needs no weekly update until its due date has passed. Then it goes quiet like any other issue.
12. If it still isn't done when the next one is due, it closes as missed and stays in the history.
13. The next date counts from the schedule, not from the day the vendor came, so one late visit doesn't move the year. For a legal deadline, a person checks the next date against the certificate.
14. Recording a visit takes one tap, and a date if it wasn't today. A service report or a photo can go with it, and "Found a problem" opens a new issue for the same equipment.

**Pages**

15. Maintenance opens on a timeline of what is overdue and what is coming: servicing, inspections, and the days contracts and warranties end. The equipment list is its second view. The owner has seen a rough mockup and wants to see it properly before settling this.
16. Servicing issues are in the same list as the others, with a "repeats" mark and a filter to hide them. Problems come above routine servicing.

**QR codes (2026-12-26)**

17. Each item can have a sticker. Scanning it with the phone's own camera opens the item's page, where Record visit and Report a problem come first.
18. The sticker belongs to the place, so it stays when what is there is replaced.
19. Only signed-in council members and agents can open one. Anyone else gets the sign-in page.
20. Stickers can be printed from the equipment list, or blank: stick them on, then scan each one to say what it is.
21. A visit recorded from a scan says so in the history. It is a hint, not proof, and nobody has to scan.
22. They wait until Issues is built.

## How it works

### Records

| Table               | Holds                                                                                                           |
| ------------------- | --------------------------------------------------------------------------------------------------------------- |
| `Equipment`         | Name, location, vendor, notes, and when it was retired                                                          |
| `EquipmentUnit`     | What is or was in that place: model, serial number, and the days it was put in and replaced                     |
| `EquipmentFile`     | An item and a file, and the unit when the file is only about that one, such as its warranty                     |
| `Schedule`          | Name, how often, the first due date, who owns its issues, whether it is a legal deadline, and when it was ended |
| `ScheduleEquipment` | A schedule and an item it covers                                                                                |
| `Visit`             | One cycle: its schedule, its due date, its issue, the day it was done, and whether it was missed                |
| `VisitEquipment`    | A visit, an item and the unit that was there, and whether it was done                                           |
| `EquipmentTag`      | A sticker's code, the item it is on once someone has said, and when it was stopped                              |
| `IssueEquipment`    | Any other issue and the item it is about                                                                        |

- Every table reaches a `teamId`, and nothing cascades from a person.
- Equipment is retired, never deleted, so its history stays.
- Due dates are days in the estate's timezone. They are worked out from the first due date by one pure function, so a schedule due on the 31st goes to the 28th in February and back to the 31st in March.
- "Overdue" and "planned" are worked out and never stored. Planned visits have no rows: a visit is written when its issue opens.
- A warranty or contract that goes to the trash leaves the timeline.

### Opening and closing visits

- A daily cron opens the issues that are near enough and closes the missed ones. A unique index on the schedule and due date means running twice opens nothing twice.
- An issue never opens before the last one was due, so something fortnightly doesn't have two open at once.
- Between the day a new one opens and the day it is due, last month's can still be open and be recorded.
- A visit is done when every item is ticked. With some left, the issue stays open for those, and only those count as missed.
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

`maintenance` calls `issues` and `files`, and neither calls it back, which keeps to the directions in [`0018`](0018_estate-app-architecture.md). `issues` knows only that an issue came from a schedule. The visit's part of the issue page is a component of `maintenance`.

### Permissions

| Permission           | Allows                                                    | Who                    |
| -------------------- | --------------------------------------------------------- | ---------------------- |
| `maintenance.view`   | See equipment, schedules and history                      | Admin, agents, council |
| `maintenance.update` | Add and change equipment and schedules, and record visits | Admin, agents, council |

### Legal deadlines

Checked on 2026-12-25. Someone should confirm them for this estate before they are entered.

- **Lifts:** serviced [as the manufacturer recommends or at least monthly](https://www1.bca.gov.sg/safety-and-standards/lifts-escalators-and-mechanised-car-parking-systems/fixed-installations-legislations/periodic-maintenance-requirements/), whichever is more often, with a yearly inspection and test.
- **Structure:** inspected [every 10 years](https://www1.bca.gov.sg/safety-and-standards/periodic-building-inspections/periodic-structural-inspection/) for residential buildings.
- **Facade:** inspected [every 7 years](https://www1.bca.gov.sg/resources/newsroom/new-regulations-for-periodic-inspection-of-building-fa-ades-to-start-from-1-january-2022/) for buildings over 20 years old and taller than 13 metres.
- **Not confirmed:** the fire certificate, and cleaning water tanks.

The app doesn't know the law. A schedule marked as a legal deadline asks for the next date from the certificate when a visit is recorded, and suggests the one from the schedule.

## Steps

Each is one pull request with its tests, and the app works after every one. Steps 1 and 2 can start before Issues is built. The rest need steps 2 and 3 of `0024`.

1. **Sketch it** in `apps/design`: the timeline, the equipment list, an item's page, and a servicing issue, on desktop and phone. The timeline and what Maintenance opens on are the questions to settle.
2. **Equipment.** Tables, permissions, events, the list and an item's page with its files, replacing a unit, and retiring an item. Tests: a replaced unit keeps its history and files, another estate's equipment or file can't be linked, and a retired item still opens.
3. **Schedules and visits.** Schedules, the daily cron, the servicing issue, recording a visit, missed ones, and the "repeats" mark and filter in Issues. Tests: the last day of the month, running the cron twice, a late visit that doesn't move the next date, some items left unticked, a missed visit, no weekly reminder before the due date, and "Found a problem" linking the item.
4. **QR codes.** Stickers to print, named or blank, the page a scan opens, and saying what a blank one is on. Try printed ones first, outdoors and on something curved, to settle their size and material. Tests: a signed-out scan coming back to the item, another estate's sticker, one that was stopped, two people claiming the same blank one, and a visit recorded from a scan.
5. **The timeline.** What is overdue, open and planned, with the days contracts and warranties end. Tests: a file in the trash, a contract with no end date, and one contract covering several items showing once.
6. **Many items at once.** Add a numbered set, such as 24 extinguishers, and split an entry into items: the old entry is retired with its history and the new items take its place in its schedules.
7. **Let the AI read.** From a contract, suggest the equipment, dates and schedule. From a service report, suggest which items were done and what was found. As in Issues, a person confirms before anything is saved. Try it on real contracts and reports first.

## Assumed, for the owner to check

These came up while writing and weren't asked:

- Council members can change equipment and schedules, as they can issues.
- Recording a visit is the only way to finish a servicing issue.
- A schedule can be ended, which stops new issues and keeps its history.
- A servicing that is overdue shows as overdue the next day, and its owner is emailed a week after that.

## Not in this version

- Accounts for vendors, or letting them record their own visits.
- Costs, spare parts, meter readings and sensors.
- Booking the vendor from the app.
- Residents scanning a sticker to report a problem. It could answer how they raise issues later.
- Inspection checklists, which would open from the same stickers.
- Starting a tender when a contract is about to end. The timeline shows the date.
