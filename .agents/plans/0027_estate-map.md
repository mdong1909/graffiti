---
date: 2026-12-26
title: Put the estate's map in the app
status: in progress
---

## Goal

One plan of the estate that everyone can open to see where things are: stacks, shared places, cameras, and what people have noted at each. It is set up once from the estate's drawings and then rarely changes, while the notes and cameras on it do.

It was sketched in `apps/design` first ([#210](https://github.com/mdong1909/graffiti/pull/210)).

**Done when** an admin can import the estate's map file in the real app, and a council member can open Map, press the pool, and leave a note there that is still there tomorrow.

## Owner decisions (2026-12-25)

Don't reopen these without the owner.

1. The map is a plan from above, a floor at a time, and includes the basement. No 3D, side view, street map or pins on a blueprint.
2. Pressing a stack, tower or place such as the pool shows its details.
3. The map is not written in the code. It is imported, and saved in the database.
4. It is set up at the very beginning and not changed until later.
5. People can put notes, cameras and equipment on it.
6. Equipment comes from the Equipment tool ([`0025`](0025_equipment-feature.md)), not from a list of the map's own.

## How it works

### The map file

One JSON file, version 1, with the floors, towers, stacks, places and pins. Its shape and its checks are in `packages/shared/src/estate-map/map-file.ts`, used by the browser before importing and by the server when saving. The file is made outside the app, by tracing the drawings.

What is saved is always a map file that would pass those checks, so **Download map file** gives a backup that can be imported again.

### Records

| Table       | Holds                                                                                              |
| ----------- | -------------------------------------------------------------------------------------------------- |
| `EstateMap` | One for each team: its name, the drawing as one JSON document, and who last imported it            |
| `MapPin`    | A note or camera: its spot, floor, level, the place it belongs to, its words, and who put it there |

- The drawing is one document because it is only ever read and replaced whole. Pins are rows because people change them one at a time.
- A stack or place is known by its id in the file. An issue or a piece of equipment can point at that id later, so a corrected file must keep the ids.
- Pins are deleted when they're removed, after a question. Nothing about a pin goes in the activity, because an event can never be deleted and a camera's place shouldn't be in one.

### Adding it

The map is added and replaced in the estate settings, in a section of its own (2026-12-26). Until it's there, Map is locked for everyone: it has a lock wherever it's listed, and opening it says why, with a link to the settings for an admin.

### Moving around it

The plan can be dragged, zoomed and turned (2026-12-26). Names and pins stay level, and stop growing at their own size, so zooming in makes room between pins that are close together. On a phone one finger scrolls the page past the whole map, and drags the map once it's enlarged. The plain wheel scrolls the page; with Ctrl or ⌘ it zooms, as on Graffiti's diagrams.

### Importing again

- The new drawing replaces the old one, and the pins people have added stay where they are.
- Pins in the file are only added when the map has none, so importing a backup doesn't add everything twice.
- A pin whose place isn't in the new file keeps its spot and belongs to nowhere in particular.
- A file without a floor that has pins on it is refused, with how many there are, because nobody could see them again.

### Permissions

| Permission     | Allows                                 | Who                    |
| -------------- | -------------------------------------- | ---------------------- |
| `map.view`     | See the map with its notes and cameras | Admin, agents, council |
| `map.annotate` | Add, change and remove pins            | Admin, agents, council |
| `map.manage`   | Import the map, or replace it          | Admin                  |

### Shared code

The map's parts are in `packages/ui/src/estate-map`, and what they work out is in `packages/shared/src/estate-map`. The app and the design sketch draw the same component: the app gives it saved pins, and the sketch gives it made-up equipment and issues too.

## Steps

1. **Version 1.** The tables, permissions, import, the page, notes and cameras, and the example estate in the seed. Tests: a bad file, another estate's map, an agent importing, a pin at a place that doesn't exist, replacing a map that has pins, and a note that is still there after a reload.
2. **Equipment** (2026-12-26). A pin points at an item, or at a tile whose things are only counted, and shows its name, icon and place from the Equipment tool. An item can be on the map once. Its panel in Equipment links to it, or starts putting it there. Retired equipment stays where it is and says so, but can't be added.
3. **Issues**. An issue can say which stack, place or piece of equipment it is about. The place shows its open ones, and an equipment pin says how many are open about it and whether one is overdue.

## Assumed, for the owner to check

- Everyone who can sign in can see where the cameras are. They are all agents or council members.
- Anyone who can see the map can change or remove anyone's note or camera.
- Only an admin can import or replace the map.

## Not in this version

- Drawing or correcting the map inside the app.
- Undoing an import. Download the map file first.
- Photos on a note, and who wrote it. The person is saved, but not shown.
