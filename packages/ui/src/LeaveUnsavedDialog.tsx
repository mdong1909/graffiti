import { Button, Text } from "@mantine/core";
import { WarningIcon } from "@phosphor-icons/react";

import { Dialog } from "./Dialog.tsx";
import { FormSection } from "./FormSection.tsx";
import { LoadingButton } from "./LoadingButton.tsx";

/**
 * Asks before someone leaves a page that saves by itself while a change isn't saved. `isSaving` is while it's on its
 * way. Without `onTryAgain` it can't be saved any more, so there's only staying or leaving.
 */
export const LeaveUnsavedDialog = ({
  opened,
  hasFailed,
  isSaving,
  onStay,
  onLeave,
  onTryAgain,
}: {
  opened: boolean;
  /** It couldn't be saved, rather than taking a while. */
  hasFailed: boolean;
  isSaving: boolean;
  onStay: () => void;
  onLeave: () => void;
  onTryAgain?: (() => void) | undefined;
}) => (
  <Dialog
    opened={opened}
    onClose={onStay}
    size="xs"
    icon={WarningIcon}
    title="Leave without saving?"
    footer={
      <>
        <Button variant="default" onClick={onStay}>
          Stay
        </Button>
        {onTryAgain && (
          <LoadingButton
            variant="default"
            loading={isSaving}
            loadingLabel="Saving…"
            onClick={onTryAgain}
          >
            Try again
          </LoadingButton>
        )}
        <Button color="red" onClick={onLeave}>
          Leave
        </Button>
      </>
    }
  >
    <FormSection>
      <Text size="sm">
        {hasFailed
          ? "Your last change isn’t saved, and leaving loses it."
          : "Your last change is still being saved, and leaving now may lose it."}
      </Text>
    </FormSection>
  </Dialog>
);
