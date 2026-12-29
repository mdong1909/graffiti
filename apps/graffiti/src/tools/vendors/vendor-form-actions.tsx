import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Group } from "@mantine/core";
import { ArrowsMergeIcon, ClockCounterClockwiseIcon, TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";

import type { VendorActions } from "./use-vendor-actions";

type VendorFormActionsProps = {
  vendor: Vendor;
  actions: Pick<VendorActions, "setArchived" | "remove">;
  /** Something typed isn't saved, which a merge would lose. */
  hasChanges: boolean;
  onMerge: (() => void) | undefined;
  onClose: () => void;
};

/** What's rarely done to a vendor, under the fields of its form. */
export const VendorFormActions = ({
  vendor,
  actions,
  hasChanges,
  onMerge,
  onClose,
}: VendorFormActionsProps) => {
  const { id, name, archivedOn, canDelete } = vendor;
  const [isDeleting, setIsDeleting] = useState(false);
  const isArchived = archivedOn !== null;
  const putBack = usePendingAction(
    async () => await actions.setArchived({ id, isArchived: false }),
  );

  if (!isArchived && !onMerge && !canDelete) {
    return null;
  }

  return (
    <FormSection title="More" divider>
      <Group gap="xs">
        {isArchived && (
          <LoadingButton
            variant="default"
            size="xs"
            leftSection={<ClockCounterClockwiseIcon size={14} />}
            loading={putBack.pending}
            loadingLabel="Saving…"
            onClick={() => putBack.run()}
          >
            Put back in the list
          </LoadingButton>
        )}
        {onMerge && (
          <Button
            variant="default"
            size="xs"
            leftSection={<ArrowsMergeIcon size={14} />}
            disabled={hasChanges}
            onClick={onMerge}
          >
            Merge with another…
          </Button>
        )}
        {canDelete && (
          <Button
            variant="default"
            color="red"
            size="xs"
            leftSection={<TrashIcon size={14} />}
            onClick={() => setIsDeleting(true)}
          >
            Delete…
          </Button>
        )}
      </Group>
      {onMerge && hasChanges && (
        <ControlNote tone="info">Save your changes before merging.</ControlNote>
      )}
      {putBack.error && <ControlNote>{putBack.error}</ControlNote>}
      <ConfirmModal
        opened={isDeleting}
        onClose={() => setIsDeleting(false)}
        title={`Delete ${name}?`}
        action="Delete"
        loadingLabel="Deleting…"
        onConfirm={async () => {
          const problem = await actions.remove(id);

          if (!problem) {
            onClose();
          }

          return problem;
        }}
      >
        Nothing links to it. Its contacts go with it, and it can’t be undone.
      </ConfirmModal>
    </FormSection>
  );
};
