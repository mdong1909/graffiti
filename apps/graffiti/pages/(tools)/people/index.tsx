import { useHead } from "@void/react";
import { useListView, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../../src/shared/fate-page";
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

export const clientProps: PageClientProps<"/people"> = () => NAVIGATED_PAGE;

export default function PeopleRoute(page: Props) {
  useHead({ title: "People" });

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

  // Null once the person's membership ended while the page was open.
  if (!page) {
    return null;
  }

  return <PeoplePage people={rows} />;
};
