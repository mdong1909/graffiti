import { useRefreshWhileVisible } from "@graffiti/client/useRefreshWhileVisible.ts";
import { useRefetch, useRequest, useView } from "react-fate";

import { issueActivityRequest, IssueActivityView } from "./views";

/** What was said and done about an issue, with its files and links. Suspends until it's in. */
export const useIssueActivity = (id: string) => {
  // Not `usePageRequest`, which reads it once a visit: another issue can have named this one since it was last open,
  // and nothing in the list says so.
  const { issue } = useRequest(issueActivityRequest(id), { mode: "stale-while-revalidate" });

  useRefreshWhileVisible(useRefetch(issueActivityRequest(id)));

  return useView(IssueActivityView, issue)?.activity ?? null;
};
