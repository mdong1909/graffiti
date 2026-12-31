import { useMemo } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "../../client/fate/unwrap-mutation";
import { useDropTarget } from "../files/file-upload";
import type { DropTarget } from "../files/file-upload";
import { getSharedWith } from "./sees-issue";
import { IssueView } from "./views";
import type { IssueRow } from "./views";

/** Puts files dropped anywhere in the window on the issue that's open. They are in Files too. */
export const useIssueDrops = (issue: Pick<IssueRow, "id" | "number" | "sharedWith">) => {
  const fate = useFateClient();
  const { id, number } = issue;
  const vendors = getSharedWith(issue);
  const seenBy = vendors.length > 1 ? `${vendors.length} vendors` : vendors.at(0);

  useDropTarget(
    useMemo(
      (): DropTarget => ({
        name: `#${number}`,
        dropLabel: (count) => {
          const what = count === 0 ? "" : count === 1 ? " 1 file" : ` ${count} files`;

          return `Drop to attach${what} to #${number}${seenBy ? `, which ${seenBy} can see` : ""}`;
        },
        // The one in Files can have been signed since, which a vendor would then see. A vendor can't attach the
        // estate's own either.
        takesExisting: !seenBy,
        attach: async (fileId) => {
          await unwrapMutation(
            fate.mutations.issue.addFile({
              input: {
                id,
                fileId,
              },
              view: IssueView,
            }),
          );
        },
      }),
      [fate, id, number, seenBy],
    ),
  );
};
