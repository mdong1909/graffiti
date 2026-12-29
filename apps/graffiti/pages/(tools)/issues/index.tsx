import { useHead } from "@void/react";
import { useListView, useRefetch, useView, useViews } from "react-fate";
import { usePageRequest } from "void-fate/react";
import type { FatePageMode } from "void-fate/react";
import type { PageClientProps } from "void/routes";

import { AppFatePage } from "../../../src/client/fate/app-fate-page";
import { NAVIGATED_PAGE } from "../../../src/shared/fate-page";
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

export const clientProps: PageClientProps<"/issues"> = () => NAVIGATED_PAGE;

export default function IssuesPage(page: Props) {
  useHead({ title: "Issues" });

  return (
    <AppFatePage {...page} record="issues">
      {(mode) => <IssuesContent mode={mode} />}
    </AppFatePage>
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
      vendorNames={page?.vendorNames ?? []}
      contractorVendors={page?.contractorVendors ?? []}
      projects={page?.projects ?? []}
      onRefresh={async () => {
        await refetch();
      }}
    />
  );
};
