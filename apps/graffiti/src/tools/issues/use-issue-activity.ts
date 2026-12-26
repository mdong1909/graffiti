import { useRefreshWhileVisible } from "@graffiti/client/useRefreshWhileVisible.ts";
import { useRefetch, useView } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { issueActivityRequest, IssueActivityView } from "./views";

/** What was said and done about an issue, with its files and links. Suspends until it's in. */
export const useIssueActivity = (id: string) => {
  const { issue } = usePageRequest(issueActivityRequest(id), { mode: "stale-while-revalidate" });

  useRefreshWhileVisible(useRefetch(issueActivityRequest(id)));

  return useView(IssueActivityView, issue)?.activity ?? null;
};
