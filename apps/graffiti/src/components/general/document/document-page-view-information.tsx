import { useIsMounted } from "@graffiti/lib/client-only/hooks/use-is-mounted";
import type { FactGroup } from "@graffiti/ui/primitives/fact-grid";
import { SkeletonLine } from "@graffiti/ui/primitives/skeletons";
import { CalendarBlankIcon, ClockIcon, UserIcon } from "@phosphor-icons/react";
import { DateTime } from "luxon";

import type { TDocumentPageEnvelope } from "~/client/envelope/records";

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
        icon: UserIcon,
        value: userId === envelope.userId ? "You" : (envelope.user.name ?? envelope.user.email),
      },
    ],
    [
      {
        label: "Created",
        icon: CalendarBlankIcon,
        value: isMounted ? (
          DateTime.fromJSDate(envelope.createdAt).setLocale("en-US").toFormat("MMMM d, yyyy")
        ) : (
          <SkeletonLine width={96} />
        ),
      },
      {
        label: "Last modified",
        icon: ClockIcon,
        value: isMounted ? (
          DateTime.fromJSDate(envelope.updatedAt).setLocale("en-US").toRelative()
        ) : (
          <SkeletonLine width={96} />
        ),
      },
    ],
  ];
};
