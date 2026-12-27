import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { countDailyEvents, findEvents, findLastEvents } from "./find-events.server";
import type { DailyEventCounts, PersonEventRecord } from "./find-events.server";
import { findPeople } from "./find-people.server";
import type { PersonDetails } from "./find-people.server";

const MAX_EVENTS_PAGE_SIZE = 100;

export const personEventDataView = dataView<PersonEventRecord>("PersonEvent")({
  id: true,
  kind: true,
  title: true,
  sentence: true,
  detail: true,
  href: true,
  at: true,
});

export type PersonEvent = Entity<typeof personEventDataView, "PersonEvent">;

/** Read only as part of a person. */
export const personEventType = fateType<PersonEventRecord>({
  view: personEventDataView,
  byIds: async () => [],
});

type LastEvent = Pick<PersonEventRecord, "kind" | "title" | "sentence" | "at">;

/** Someone in the estate, by their account's id. */
type PersonRecord = PersonDetails & {
  /** The latest thing they did. Only in the list of people, since their own page has every event. */
  lastEvent?: LastEvent | null;
  /** How much they did each day of the last year, from the tools the viewer may see. Only on their own page. */
  activity?: DailyEventCounts | null;
  /** What they did, the latest first, from the tools the viewer may see. Empty in the list of people. */
  events: Array<PersonEventRecord>;
};

export const personDataView = dataView<PersonRecord>("Person")({
  id: true,
  name: true,
  email: true,
  avatarImageId: true,
  whatsappNumber: true,
  role: true,
  isAdmin: true,
  joinedAt: true,
  lastEvent: true,
  activity: true,
  events: list(personEventDataView),
});

export type Person = Entity<typeof personDataView, "Person", { events: Array<PersonEvent> }>;

type PeoplePageRecord = {
  /** The estate's id. */
  id: string;
  people: Array<PersonRecord>;
};

export const peoplePageDataView = dataView<PeoplePageRecord>("PeoplePage")({
  id: true,
  people: list(personDataView),
});

export type PeoplePage = Entity<typeof peoplePageDataView, "PeoplePage", { people: Array<Person> }>;

const findPeopleFor = async (ctx: FateContext, ids?: ReadonlyArray<string>) => {
  const membership = await ctx.getMembership();

  return ctx.viewer && membership
    ? await findPeople({
        viewerId: ctx.viewer.id,
        membership,
        ids,
      })
    : [];
};

export const personType = fateType<PersonRecord>({
  view: personDataView,
  maxPageSize: MAX_EVENTS_PAGE_SIZE,
  byIds: async ({ ctx, ids, plan }) => {
    const membership = await ctx.getMembership();

    if (!membership) {
      return [];
    }

    const { estateId } = membership;
    const window = plan.root.relations.get("events")?.window;

    if (window?.direction === "backward") {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Activity only goes back in time",
      });
    }

    const people = await findPeopleFor(ctx, ids);
    const canReadEvents = hasPermission(membership, "feed.view");

    return await Promise.all(
      people.map(async (person) => ({
        ...person,
        activity:
          canReadEvents && plan.selectedPaths.has("activity")
            ? await countDailyEvents({
                estateId,
                access: membership,
                actorId: Number(person.id),
              })
            : null,
        events:
          window && canReadEvents
            ? await findEvents({
                estateId,
                access: membership,
                actorId: Number(person.id),
                after: window.cursor,
                take: window.take,
              })
            : [],
      })),
    );
  },
  root: {
    name: "person",
    id: (_ctx, args) => (typeof args?.id === "string" ? args.id : null),
  },
});

export const peoplePageType = fateType<PeoplePageRecord>({
  view: peoplePageDataView,
  byIds: async ({ ctx, ids }) => {
    const membership = await ctx.getMembership();
    const id = String(membership?.estateId);

    if (!membership || !ids.includes(id)) {
      return [];
    }

    const [people, lastEvents] = await Promise.all([
      findPeopleFor(ctx),
      hasPermission(membership, "feed.view")
        ? findLastEvents({ estateId: membership.estateId, access: membership })
        : null,
    ]);

    return [
      {
        id,
        people: people.map((person) => ({
          ...person,
          lastEvent: lastEvents?.get(Number(person.id)) ?? null,
          events: [],
        })),
      },
    ];
  },
  root: {
    name: "people",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.estateId) : null;
    },
  },
});

export default [personEventType, personType, peoplePageType];
