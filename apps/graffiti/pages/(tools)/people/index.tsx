import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { PeoplePage } from "../../../src/tools/people/people-page";
import {
  peoplePageRequests,
  PeoplePageView,
  peopleRequest,
  PersonListView,
  PersonRowView,
} from "../../../src/tools/people/views";
import type { Props } from "./index.server";

export const prefetch = peoplePageRequests.prefetch();

export default function PeopleRoute(page: Props) {
  return (
    <AppFatePage {...page} record="people">
      {(mode) => <PeopleContent mode={mode} />}
    </AppFatePage>
  );
}

const PeopleContent = ({ mode }: { mode: FatePageMode }) => {
  const { people } = usePageRequest(peopleRequest(), { mode });
  const page = useView(PeoplePageView, people);
  const [items = []] = useListView(PersonListView, page?.people);
  const rows = useViews(
    PersonRowView,
    items.map(({ node }) => node),
  );

  return <PeoplePage people={rows} />;
};
