// @ts-nocheck -- it reads records, and there is no server to type them yet

import { view } from "react-fate";

import type { Viewer } from "../../records.ts";

/*
 * Plain selections, not views of their own, so `readView` hands back the whole tree at once:
 * the circle is read outside React, by the search box and the editor's pickers.
 */
const person = { id: true, name: true, email: true, title: true } as const;
const people = { items: { node: person } } as const;
const team = {
  id: true,
  name: true,
  iconVersion: true,
  lead: { id: true, person: { id: true, name: true, email: true } },
} as const;

/**
 * The people and teams the viewer knows, which search and mentions match as someone types,
 * before the server answers (`peopleCircle.ts`). Every part is a field fate already has, kept
 * in fate's per-account cache like any other request.
 */
export const PeopleCircleView = view<Viewer>()({
  id: true,
  person: { ...person, manager: person, reports: people, peers: people },
  team: { ...team, members: people, parent: team },
  recentPeople: people,
  recentTeams: { items: { node: team } },
});

export const PEOPLE_CIRCLE_REQUEST = { viewer: { view: PeopleCircleView } } as const;
