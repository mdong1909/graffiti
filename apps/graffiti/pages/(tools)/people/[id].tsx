import { useListView, useView, useViews } from "react-fate";
import type { ViewRef } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { GenericErrorLayout } from "../../../src/client/layouts/generic-error-layout";
import { FeedEventListView, FeedEventView } from "../../../src/tools/feed/views";
import { PersonPage } from "../../../src/tools/people/person-page";
import { personPageRequests, personRequest, PersonView } from "../../../src/tools/people/views";
import type { Props } from "./[id].server";

export const prefetch = personPageRequests.prefetch(({ params }) => params.id ?? null);

export default function PersonRoute({ id, name: _, ...page }: Props) {
  return (
    <AppFatePage {...page} record={id}>
      {(mode) => <PersonContent id={id} mode={mode} />}
    </AppFatePage>
  );
}

const PersonContent = ({ id, mode }: { id: string; mode: FatePageMode }) => {
  const { person } = usePageRequest(personRequest(id), { mode });

  return person ? <LoadedPerson person={person} /> : <GenericErrorLayout errorCode={404} />;
};

const LoadedPerson = ({ person: ref }: { person: ViewRef<"Person"> }) => {
  const person = useView(PersonView, ref);
  const [items = [], loadNext] = useListView(FeedEventListView, person.events);
  const events = useViews(
    FeedEventView,
    items.map(({ node }) => node),
  );

  return <PersonPage person={person} events={events} loadMore={loadNext} />;
};
