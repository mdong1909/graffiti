import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { Vendor } from "@graffiti/shared/vendors/vendor.ts";
import { ConfirmModal } from "@graffiti/ui/ConfirmModal";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Button, Group } from "@mantine/core";
import {
  ArchiveIcon,
  ArrowsMergeIcon,
  ClockCounterClockwiseIcon,
  TrashIcon,
} from "@phosphor-icons/react";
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
  vendor: { id, name, archivedOn, canDelete },
  actions,
  hasChanges,
  onMerge,
  onClose,
}: VendorFormActionsProps) => {
  const [isDeleting, setIsDeleting] = useState(false);
  const isArchived = archivedOn !== null;
  const archive = usePendingAction(
    async () => await actions.setArchived({ id, isArchived: !isArchived }),
  );

  return (
    <FormSection title="More" divider>
      <Group gap="xs">
        <LoadingButton
          variant="default"
          size="xs"
          leftSection={
            isArchived ? <ClockCounterClockwiseIcon size={14} /> : <ArchiveIcon size={14} />
          }
          loading={archive.pending}
          loadingLabel="Saving…"
          onClick={() => archive.run()}
        >
          {isArchived ? "Put back in the list" : "Archive"}
        </LoadingButton>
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
      {archive.error && <ControlNote>{archive.error}</ControlNote>}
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
