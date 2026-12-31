import { describeIssueDrop } from "@graffiti/shared/issues/describeIssueDrop.ts";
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
  const sharedWith = getSharedWith(issue);
  // One value for the memo: each read of the issue gives a new list.
  const vendors = JSON.stringify(sharedWith);

  useDropTarget(
    useMemo(
      (): DropTarget => ({
        name: `#${number}`,
        dropLabel: (count) => describeIssueDrop({ count, number, sharedWith }),
        // The one in Files can have been signed since, which a vendor would then see. A vendor can't attach the
        // estate's own either.
        takesExisting: sharedWith.length === 0,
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
      // oxlint-disable-next-line react/exhaustive-deps -- `vendors` stands for `sharedWith`
      [fate, id, number, vendors],
    ),
  );
};
