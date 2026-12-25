import { useView } from "react-fate";
import { usePageRequest } from "void-fate/react";

import { issueRequest, IssueView } from "./views";

/** What was said and done about an issue, with its files and links. Suspends until it's in. */
export const useIssueActivity = (id: string) => {
  const { issue } = usePageRequest(issueRequest(id), { mode: "stale-while-revalidate" });

  return useView(IssueView, issue)?.activity ?? null;
};
