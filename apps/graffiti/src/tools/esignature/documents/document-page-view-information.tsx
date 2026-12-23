import { useIsMounted } from "@graffiti/client/hooks/use-is-mounted.ts";
import type { FactGroup } from "@graffiti/ui/FactGrid";
import { SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { PageFact } from "@graffiti/ui/PageFact";
import { CalendarBlankIcon, ClockIcon, UserIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";

import type { TDocumentPageEnvelope } from "./records";

/**
 * The document's facts for its page's side column: who uploaded it, then when it was made and last
 * changed.
 */
export const useDocumentPageViewFacts = (
  envelope: TDocumentPageEnvelope,
  userId: number,
): Array<FactGroup> => {
  // The page is server-rendered: the dates wait for the browser's clock and time zone so hydration matches.
  const isMounted = useIsMounted();

  return [
    [
      {
        label: "Uploaded by",
        value: (
          <PageFact icon={UserIcon}>
            {userId === envelope.userId ? "You" : (envelope.user.name ?? envelope.user.email)}
          </PageFact>
        ),
      },
    ],
    [
      {
        label: "Created",
        value: (
          <PageFact icon={CalendarBlankIcon}>
            {isMounted ? (
              DateTime.fromJSDate(envelope.createdAt).setLocale("en-US").toFormat("MMMM d, yyyy")
            ) : (
              <SkeletonLine width={96} />
            )}
          </PageFact>
        ),
      },
      {
        label: "Last modified",
        value: (
          <PageFact icon={ClockIcon}>
            {isMounted ? (
              DateTime.fromJSDate(envelope.updatedAt).setLocale("en-US").toRelative()
            ) : (
              <SkeletonLine width={96} />
            )}
          </PageFact>
        ),
      },
    ],
  ];
};
