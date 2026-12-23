// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useNavigation, useRouter } from "@void/react";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { useFateClient } from "react-fate";

import { useCurrentUser } from "../useCurrentUser.ts";
import { buildPeopleCircle, EMPTY_CIRCLE } from "./peopleCircle.ts";
import type { PeopleCircle, PeopleCircleData } from "./peopleCircle.ts";
import { PEOPLE_CIRCLE_REQUEST, PeopleCircleView } from "./views.ts";

/** A circle older than this is fetched again on the next page change, so recents follow visits. */
const REFRESH_AFTER_MS = 60_000;

type Fate = ReturnType<typeof useFateClient>;

/** Clients holding on to the circle's request, so fate never evicts it. */
const retained = new WeakSet<Fate>();

/*
 * The signed-in viewer's circle, for the search box and the editor's pickers, which match it
 * outside React. Only the browser writes it (`useSyncPeopleCircle` runs in an effect), so a
 * server render never holds anyone's circle.
 */
let current: PeopleCircle = EMPTY_CIRCLE;
const listeners = new Set<() => void>();

function setPeopleCircle(circle: PeopleCircle) {
  current = circle;
  for (const listener of listeners) {
    listener();
  }
}

/** The viewer's circle as last read from fate; empty until it loads or when signed out. */
export function getPeopleCircle(): PeopleCircle {
  return current;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const emptyCircle = () => EMPTY_CIRCLE;

/** The viewer's circle in a component, drawn again when it loads; empty in a server render. */
export function usePeopleCircle(): PeopleCircle {
  return useSyncExternalStore(subscribe, getPeopleCircle, emptyCircle);
}

const nodes = <T>(list: { items: ReadonlyArray<{ node: T }> } | null | undefined) =>
  list?.items.map(({ node }) => node) ?? [];

async function readCircle(fate: Fate, mode: "cache-first" | "network-only") {
  const { viewer } = await fate.request(PEOPLE_CIRCLE_REQUEST, { mode });
  if (!viewer) {
    return null;
  }
  const { person, team, recentPeople, recentTeams } = (
    await fate.readView(PeopleCircleView, viewer)
  ).data;
  const data: PeopleCircleData = {
    person: person && {
      ...person,
      manager: person.manager,
      reports: nodes(person.reports),
      peers: nodes(person.peers),
    },
    team: team && { ...team, members: nodes(team.members), parent: team.parent },
    recentPeople: nodes(recentPeople),
    recentTeams: nodes(recentTeams),
  };
  return buildPeopleCircle(data);
}

/**
 * Keeps the viewer's circle loaded for the typeahead: from fate's saved cache as soon as the
 * page starts, then fresh from the server, and again on a page change once it's a minute old.
 */
export function useSyncPeopleCircle() {
  const fate = useFateClient();
  const router = useRouter();
  const settled = useNavigation().state === "idle";
  const { user, connections } = useCurrentUser();
  const enabled = user !== null && connections.people !== undefined;
  const fetchedAt = useRef(0);

  useEffect(() => {
    if (!enabled) {
      setPeopleCircle(EMPTY_CIRCLE);
      fetchedAt.current = 0;
      return;
    }
    if (!settled || Date.now() - fetchedAt.current < REFRESH_AFTER_MS) {
      return;
    }
    const first = fetchedAt.current === 0;
    fetchedAt.current = Date.now();
    if (!retained.has(fate)) {
      retained.add(fate);
      fate.retain(PEOPLE_CIRCLE_REQUEST);
    }
    const publish = (circle: PeopleCircle | null) => {
      if (circle) {
        setPeopleCircle(circle);
      }
    };
    // A failed read leaves the last circle in place; search still has the server.
    const fresh = () =>
      readCircle(fate, "network-only").then(publish, () => {
        fetchedAt.current = 0;
      });
    if (first) {
      void readCircle(fate, "cache-first")
        .then(publish)
        .catch(() => {})
        .then(fresh);
    } else {
      void fresh();
    }
  }, [enabled, settled, router.path, fate]);
}
