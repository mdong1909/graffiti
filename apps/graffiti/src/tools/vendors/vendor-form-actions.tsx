import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { hasVendorAccess } from "@graffiti/shared/vendors/vendor.ts";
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
  vendor,
  actions,
  hasChanges,
  onMerge,
  onClose,
}: VendorFormActionsProps) => {
  const { id, name, archivedOn, canDelete } = vendor;
  const [isArchiving, setIsArchiving] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const isArchived = archivedOn !== null;
  const endsAccess = !isArchived && hasVendorAccess(vendor);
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
          onClick={() => (endsAccess ? setIsArchiving(true) : archive.run())}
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
        opened={isArchiving}
        onClose={() => setIsArchiving(false)}
        icon={ArchiveIcon}
        title={`Archive ${name}?`}
        action="Archive"
        loadingLabel="Archiving…"
        onConfirm={async () => await actions.setArchived({ id, isArchived: true })}
      >
        This ends access for its people. They are signed out at once, and no issue is shared with
        them any more.
      </ConfirmModal>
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
