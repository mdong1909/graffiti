import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { PeoplePage, Person, PersonEvent } from "../../server/fate/server";

const EVENTS_PAGE_SIZE = 100;

/** Someone in the list. */
export const PersonRowView = view<Person>()({
  id: true,
  name: true,
  email: true,
  avatarImageId: true,
  role: true,
  isAdmin: true,
  lastEvent: true,
});

export const PersonListView = {
  items: {
    node: PersonRowView,
  },
} as const;

export const PeoplePageView = view<PeoplePage>()({
  id: true,
  people: PersonListView,
});

export const PersonEventView = view<PersonEvent>()({
  id: true,
  kind: true,
  title: true,
  sentence: true,
  detail: true,
  href: true,
  at: true,
});

export const PersonEventListView = {
  args: {
    first: EVENTS_PAGE_SIZE,
  },
  items: {
    node: PersonEventView,
  },
} as const;

/** Someone's own page. */
export const PersonView = view<Person>()({
  id: true,
  name: true,
  email: true,
  avatarImageId: true,
  whatsappNumber: true,
  role: true,
  isAdmin: true,
  joinedAt: true,
  activity: true,
  events: PersonEventListView,
});

export const peopleRequest = () =>
  ({
    people: {
      view: PeoplePageView,
    },
  }) as const;

export const personRequest = (id: string) =>
  ({
    person: {
      args: {
        id,
      },
      view: PersonView,
    },
  }) as const;

export const peoplePageRequests = definePageRequests(() => ({
  people: peopleRequest(),
}));

export const personPageRequests = definePageRequests((id: string) => ({
  person: personRequest(id),
}));

export type PersonEventRow = Pick<PersonEvent, Exclude<keyof PersonEvent, "__typename">>;
export type PersonRow = Pick<
  Person,
  "id" | "name" | "email" | "avatarImageId" | "role" | "isAdmin" | "lastEvent"
>;
export type PersonProfileRow = Pick<
  Person,
  Exclude<keyof Person, "__typename" | "events" | "lastEvent">
>;
