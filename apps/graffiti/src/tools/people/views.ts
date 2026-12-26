import { definePageRequests } from "@graffiti/shared/fate/pageRequests.ts";
import { view } from "react-fate";

import type { PeoplePage, Person } from "../../server/fate/server";
import { FeedEventListView } from "../feed/views";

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
  events: FeedEventListView,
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

export type PersonRow = Pick<
  Person,
  "id" | "name" | "email" | "avatarImageId" | "role" | "isAdmin" | "lastEvent"
>;
export type PersonProfileRow = Pick<
  Person,
  Exclude<keyof Person, "__typename" | "events" | "lastEvent">
>;
