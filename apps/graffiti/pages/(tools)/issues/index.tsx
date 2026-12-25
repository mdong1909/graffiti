import { TimeProvider } from "@graffiti/ui/TimeProvider";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { IssueInbox } from "../../../src/tools/issues/issue-inbox";
import {
  IssueListView,
  IssueRowView,
  issuesPageRequests,
  issuesRequest,
  IssuesPageView,
} from "../../../src/tools/issues/views";
import type { Props } from "./index.server";

export const prefetch = issuesPageRequests.prefetch();

export default function IssuesPage({ timeZone, renderedAt, ...page }: Props) {
  return (
    <TimeProvider clock={{ timeZone }} renderedAt={renderedAt}>
      <AppFatePage {...page} record="issues">
        {(mode) => <IssuesContent mode={mode} />}
      </AppFatePage>
    </TimeProvider>
  );
}

const IssuesContent = ({ mode }: { mode: FatePageMode }) => {
  const { issues } = usePageRequest(issuesRequest(), { mode });
  const refetch = useRefetch(issuesRequest());
  const page = useView(IssuesPageView, issues);
  const [items = []] = useListView(IssueListView, page?.issues);
  const rows = useViews(
    IssueRowView,
    items.map(({ node }) => node),
  );

  return (
    <IssueInbox
      issues={rows}
      members={page?.members ?? []}
      categories={page?.categories ?? []}
      onCreated={async () => {
        await refetch();
      }}
    />
  );
};
