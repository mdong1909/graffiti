import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { VendorAccess } from "@graffiti/shared/vendors/vendor.ts";
import { Button, Checkbox, Stack } from "@mantine/core";
import { ShareNetworkIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { Dialog } from "../Dialog.tsx";
import { FormSection } from "../FormSection.tsx";
import { LoadingButton } from "../LoadingButton.tsx";

type ShareAgainDialogProps = {
  vendorName: string;
  issues: VendorAccess["pastIssues"];
  onShare: (issueIds: ReadonlyArray<string>) => Promise<PendingActionOutcome>;
  onClose: () => void;
};

/** The issues a vendor saw before, none picked, because people may have written on them since. */
export const ShareAgainDialog = ({
  vendorName,
  issues,
  onShare,
  onClose,
}: ShareAgainDialogProps) => {
  const [picked, setPicked] = useState<ReadonlyArray<string>>([]);

  const share = usePendingAction(async () => {
    const problem = await onShare(picked);

    if (!problem) {
      onClose();
    }

    return problem;
  });

  return (
    <Dialog
      opened
      onClose={onClose}
      icon={ShareNetworkIcon}
      title={`Share issues with ${vendorName} again`}
      description="They will see each one’s whole history and files, with what was written while they couldn’t."
      error={share.error}
      footer={
        <>
          <Button variant="default" onClick={onClose}>
            Cancel
          </Button>
          <LoadingButton
            type="submit"
            loading={share.pending}
            loadingLabel="Sharing…"
            disabled={picked.length === 0}
          >
            Share
          </LoadingButton>
        </>
      }
      onSubmit={(event) => {
        event.preventDefault();
        share.run();
      }}
    >
      <FormSection>
        <Checkbox.Group value={[...picked]} onChange={setPicked}>
          <Stack gap="sm">
            {issues.map(({ id, number, title, newCommentCount }) => (
              <Checkbox
                key={id}
                value={id}
                label={`#${number} ${title}`}
                description={formatNewComments(newCommentCount)}
              />
            ))}
          </Stack>
        </Checkbox.Group>
      </FormSection>
    </Dialog>
  );
};

const formatNewComments = (count: number) => {
  if (count === 0) {
    return "Nothing written since";
  }

  return count === 1 ? "1 comment since" : `${count} comments since`;
};
