import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { dataView, list } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import type { FateContext } from "../../server/fate/context";
import { fateType } from "../../server/fate/define";
import { feedEventDataView } from "../feed/fate.server";
import type { FeedEvent } from "../feed/fate.server";
import { findEvents } from "../feed/find-events.server";
import type { FeedEventRecord } from "../feed/find-events.server";
import { findOpenIssues } from "../issues/find-open-issues.server";
import type { OpenIssue } from "../issues/find-open-issues.server";
import { findPeople } from "./find-people.server";
import type { PersonDetails } from "./find-people.server";

const MAX_PAGE_SIZE = 50;

/** Someone in the estate, by their account's id. */
type PersonRecord = PersonDetails & {
  /** Empty for a viewer who may not see issues, and in the list of people. */
  openIssues: Array<OpenIssue>;
  /** What they did, the latest first, from the tools the viewer may see. Empty in the list of people. */
  events: Array<FeedEventRecord>;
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
  openIssues: true,
  events: list(feedEventDataView),
});

export type Person = Entity<typeof personDataView, "Person", { events: Array<FeedEvent> }>;

type PeoplePageRecord = {
  /** The team's id. */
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
  maxPageSize: MAX_PAGE_SIZE,
  byIds: async ({ ctx, ids, plan }) => {
    const membership = await ctx.getMembership();

    if (!membership) {
      return [];
    }

    const { teamId } = membership;
    const window = plan.root.relations.get("events")?.window;

    if (window?.direction === "backward") {
      throw new AppError(AppErrorCode.INVALID_REQUEST, {
        message: "Activity only goes back in time",
      });
    }

    const withIssues =
      plan.selectedPaths.has("openIssues") && hasPermission(membership, "issues.view");
    const people = await findPeopleFor(ctx, ids);

    return await Promise.all(
      people.map(async (person) => {
        const userId = Number(person.id);
        const [openIssues, events] = await Promise.all([
          withIssues
            ? findOpenIssues({
                teamId,
                ownerId: userId,
                now: new Date(),
              })
            : [],
          window && hasPermission(membership, "feed.view")
            ? findEvents({
                teamId,
                access: membership,
                actorId: userId,
                after: window.cursor,
                take: window.take,
              })
            : [],
        ]);

        return {
          ...person,
          openIssues,
          events,
        };
      }),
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
    const id = String(membership?.teamId);

    if (!membership || !ids.includes(id)) {
      return [];
    }

    const people = await findPeopleFor(ctx);

    return [
      {
        id,
        people: people.map((person) => ({
          ...person,
          openIssues: [],
          events: [],
        })),
      },
    ];
  },
  root: {
    name: "people",
    id: async (ctx) => {
      const membership = await ctx.getMembership();

      return membership ? String(membership.teamId) : null;
    },
  },
});

export default [personType, peoplePageType];
