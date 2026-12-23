import type { Action } from "@graffiti/ui/actions";
import { ChatCenteredTextIcon } from "@phosphor-icons/react";

import type { RecentFailure } from "../../errors/index.ts";
import { openFeedback } from "./store.ts";

/**
 * Ways into the composer besides the header: a section's right-click menu, and Report this on
 * an error screen. The shell passes them to `AnchorActions` and `ErrorReporting`.
 */

/** Send feedback about this, in every section's right-click menu. */
export function feedbackAnchorActions(anchor: string, label: string | undefined): Array<Action> {
  return [
    {
      group: "other",
      label: "Send feedback about this",
      icon: ChatCenteredTextIcon,
      onSelect: () => openFeedback({ section: { anchor, title: label ?? anchor } }),
    },
  ];
}

/** Report this: a bug with the failure's reference attached. */
export function reportFailure(failure: RecentFailure) {
  openFeedback({ kind: "bug", report: { reference: failure.reference, where: failure.where } });
}
