import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { PendingActionOutcome } from "@graffiti/client/loading/usePendingAction.ts";
import { Button, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

import { Dialog } from "./Dialog.tsx";
import { FormSection } from "./FormSection.tsx";
import { LoadingButton } from "./LoadingButton.tsx";

/**
 * Asks before something that can't be taken back, like deleting what someone else wrote: a
 * trash icon and a short question as the title, a line on what happens, Cancel, and a red button
 * named for the action. An `xs` dialog, so it stays small over the page on phones too. It closes once `onConfirm` works; if it resolves to a message, that shows in the
 * footer and the modal stays open.
 */
export function ConfirmModal({
  opened,
  onClose,
  icon = TrashIcon,
  title,
  children,
  action,
  loadingLabel,
  onConfirm,
}: {
  opened: boolean;
  onClose: () => void;
  /** Another icon, when it doesn't delete: archiving, signing out. */
  icon?: Icon | undefined;
  /** The question, short: "Delete this post?" */
  title: ReactNode;
  /**
   * One line on what happens. When how many is what's at stake, bold the number with its noun, kept
   * on one line: "… will be able to read **5 comments** written while …".
   */
  children: ReactNode;
  /** The red button's label, a verb: "Delete". */
  action: string;
  /** What the red button says while it does it: "Deleting…". */
  loadingLabel: string;
  /** Does it, and resolves to why it didn't work, or nothing when it did. */
  onConfirm: () => Promise<PendingActionOutcome>;
}) {
  const confirm = usePendingAction(async () => {
    const message = await onConfirm();
    if (!message) {
      onClose();
    }
    return message;
  });
  const close = () => {
    confirm.clearError();
    onClose();
  };
  return (
    <Dialog
      opened={opened}
      onClose={close}
      size="xs"
      icon={icon}
      title={title}
      error={confirm.error}
      footer={
        <>
          <Button variant="default" onClick={close}>
            Cancel
          </Button>
          <LoadingButton
            color="red"
            loading={confirm.pending}
            loadingLabel={loadingLabel}
            onClick={() => confirm.run()}
          >
            {action}
          </LoadingButton>
        </>
      }
    >
      <FormSection>
        <Text size="sm">{children}</Text>
      </FormSection>
    </Dialog>
  );
}
