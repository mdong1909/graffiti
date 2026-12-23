// @ts-nocheck -- it reads records, and there is no server to type them yet

import type { ReactNode } from "react";
import { useListView, useRequest, useView, useViews } from "react-fate";
import type { FatePageMode } from "void-fate/react";
import { routeUrl } from "void/routes";

import type { PersonRef } from "../../client/identity/person.ts";
import { OrgChartBody } from "./OrgChartBody.tsx";
import type { OrgPerson } from "./OrgChartBody.tsx";
import { OrgCardListView, OrgCardView, OrgFocusView } from "./views.ts";

export function orgChartHref(username: string) {
  return routeUrl("/people/org/:username", { params: { username } });
}

/** Reads the org chart centered on `username` and draws `OrgChartBody` with it. */
export function OrgChart({
  username,
  mode,
  missing,
}: {
  username: string;
  mode: FatePageMode;
  /** Shown when no one has `username`. */
  missing: ReactNode;
}) {
  const { person } = useRequest({ person: { id: username, view: OrgFocusView } }, { mode });
  const focus = useView(OrgFocusView, person ?? undefined);
  const card = useView(OrgCardView, focus ?? undefined);
  const [chainItems = []] = useListView(OrgCardListView, focus?.chain);
  const [reportItems = []] = useListView(OrgCardListView, focus?.reports);
  const chain = useViews(
    OrgCardView,
    chainItems.map(({ node }) => node),
  );
  const reports = useViews(
    OrgCardView,
    reportItems.map(({ node }) => node),
  );
  if (!person || !focus || !card) {
    return missing;
  }
  return (
    <OrgChartBody
      username={username}
      focus={orgPerson(card)}
      chain={chain.map(orgPerson)}
      reports={reports.map(orgPerson)}
      reportCount={focus.reportCount}
      managerId={focus.manager ? String(focus.manager.id) : null}
      mode={mode}
    />
  );
}

/** A card's person, from `OrgCardView`. */
function orgPerson(
  person: {
    id: string | number;
    name: string | null;
    title: string | null;
    reportCount: number;
  } & PersonRef,
): OrgPerson {
  return {
    id: String(person.id),
    name: person.name,
    title: person.title,
    reportCount: person.reportCount,
    avatar: person,
  };
}
