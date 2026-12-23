// @ts-nocheck -- it reads records, and there is no server to type them yet

import { useBackgroundFateAction } from "@graffiti/client/fate/useFateAction.ts";
import { useFreshRead } from "@graffiti/client/fate/useFreshRead.ts";
// @ts-nocheck -- it reads records, and there is no server to type them yet
import { useCallback } from "react";
import { useFateClient, useLiveView } from "react-fate";

import type { Visit } from "../../shared/visits.ts";
import { RecentToolsView } from "./views.ts";

/**
 * The sidebar's Recent list, read from the visit history the server keeps for every kind of
 * page (`src/server/recent-visits.ts`). The browser reports each page as it says it is (the
 * tool it belongs to, the person or team it's about). The list the page was rendered with
 * shows until the account's live one is fetched.
 */

export interface RecentTools {
  /** Tool hrefs, most recent first. */
  hrefs: Array<string>;
  /** Reports a visit; callers report each page once, not on every render. */
  record: (visit: Visit) => void;
  /** Removes a tool from Recent on the server right away. */
  forget: (href: string) => void;
}

const NONE: Array<string> = [];

const RECENT_REQUEST = { viewer: { view: RecentToolsView } } as const;

/** `initial` is the list the page was rendered with, if it brought one. */
export function useRecentTools(initial: Array<string> | undefined): RecentTools {
  const fate = useFateClient();
  const { result } = useFreshRead(RECENT_REQUEST);
  const viewer = useLiveView(RecentToolsView, result?.viewer ?? undefined);
  const hrefs = viewer?.recentTools ?? initial ?? NONE;

  const sendVisit = useBackgroundFateAction(fate.actions.viewer.recordVisit.with(RecentToolsView));
  const record = useCallback((visit: Visit) => sendVisit({ input: visit }), [sendVisit]);

  const sendForget = useBackgroundFateAction(fate.actions.viewer.forgetVisit.with(RecentToolsView));
  const forget = useCallback(
    (href: string) =>
      sendForget({
        input: { kind: "tool", id: href },
        ...(viewer && {
          optimistic: {
            id: viewer.id,
            recentTools: viewer.recentTools.filter((entry) => entry !== href),
          },
        }),
      }),
    [sendForget, viewer],
  );

  return { hrefs, record, forget };
}
