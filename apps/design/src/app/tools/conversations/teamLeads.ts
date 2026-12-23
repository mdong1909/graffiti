// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useListView, useRequest, useView, useViews, view } from "react-fate";

import { PersonListView, PersonRowView } from "../../client/identity/views.ts";
import type { Team } from "../../records.ts";

const TeamLeadsView = view<Team>()({
  id: true,
  noAccessLeads: true,
  accessLeads: PersonListView,
});

/** What `useTeamLeads` reads. */
export function teamLeadsRequest(slug: string) {
  return { team: { id: slug, view: TeamLeadsView } } as const;
}

/** Who has a lead's rights on a team's wall, most senior first, or why nobody is named (`none`). */
export function useTeamLeads(slug: string) {
  const { team } = useRequest(teamLeadsRequest(slug));
  const data = useView(TeamLeadsView, team);
  const [items = []] = useListView(PersonListView, data?.accessLeads);
  const leads = useViews(
    PersonRowView,
    items.map(({ node }) => node),
  );
  return { leads, none: data?.noAccessLeads ?? "unread" };
}
