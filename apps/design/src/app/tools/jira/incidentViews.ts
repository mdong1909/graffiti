// @ts-nocheck -- it reads records, and there is no server to type them yet

import { view } from "react-fate";
import type { useView } from "react-fate";

import { PersonNameView } from "../../client/identity/views.ts";
import type { ComponentIncidents, IncidentBoard } from "../../records.ts";

/** What an incident's rows, Status and incident mode read of it, the people it names as refs. */
const INCIDENT_FIELDS = {
  id: true,
  key: true,
  title: true,
  severity: true,
  priority: true,
  status: true,
  state: true,
  startedAt: true,
  resolvedAt: true,
  services: true,
  owner: PersonNameView,
  ownerName: true,
  commander: PersonNameView,
  commanderName: true,
  update: true,
  updateAt: true,
  url: true,
  chatUrl: true,
  reportUrl: true,
} as const;

/** A board's incidents, read in place: each incident's own fields come with the board. */
export const IncidentBoardView = view<IncidentBoard>()({
  id: true,
  status: true,
  ongoing: { items: { node: INCIDENT_FIELDS } },
  resolved: { items: { node: INCIDENT_FIELDS } },
});

/** A service's incidents: its system's INCIDENT component and the incidents against it. */
export const ComponentIncidentsView = view<ComponentIncidents>()({
  id: true,
  component: true,
  board: IncidentBoardView,
});

type BoardLists<Item> = {
  ongoing: { items: ReadonlyArray<{ node: Item }> };
  resolved: { items: ReadonlyArray<{ node: Item }> };
};

/** A board's two lists as plain arrays: ongoing worst first, then resolved latest first. */
export function incidentLists<Item>(board: BoardLists<Item>) {
  return {
    ongoing: board.ongoing.items.map(({ node }) => node),
    resolved: board.resolved.items.map(({ node }) => node),
  };
}

/** A board as `IncidentBoardView` reads it. */
export type IncidentBoardData = NonNullable<ReturnType<typeof useView<typeof IncidentBoardView>>>;

/** One incident on a board, as its rows draw it. */
export type IncidentRowData = IncidentBoardData["ongoing"]["items"][number]["node"];
