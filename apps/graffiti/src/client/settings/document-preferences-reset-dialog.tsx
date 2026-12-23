import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Text } from "@mantine/core";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";

import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "../ui/dialogs.module.css";

export type DocumentPreferencesResetDialogProps = {
  isSubmitting: boolean;
  onReset: () => Promise<void>;
  showAiFeatures?: boolean;
};

export const DocumentPreferencesResetDialog = ({
  isSubmitting,
  onReset,
  showAiFeatures = false,
}: DocumentPreferencesResetDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const resetToDefaults = async () => {
    try {
      await onReset();
    } catch {
      // The submit handler also shows its own error.
      return `The document preferences weren't reset. Please try again.`;
    }
  };

  const confirm = usePendingAction(async () => {
    const message = await resetToDefaults();

    if (!message) {
      setIsOpen(false);
    }

    return message;
  });

  const { clearError } = confirm;

  useEffect(() => {
    if (!isOpen) {
      clearError();
    }
  }, [isOpen, clearError]);

  return (
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>
        <Button color="red" type="button" size="xs" disabled={isSubmitting}>
          Reset to defaults
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => !confirm.pending && setIsOpen(false)}
        size="xs"
        icon={ArrowCounterClockwiseIcon}
        title="Reset document preferences?"
        error={confirm.error}
        footer={
          <>
            <Button variant="default" disabled={confirm.pending} onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button color="red" loading={confirm.pending} onClick={() => confirm.run()}>
              Reset
            </Button>
          </>
        }
      >
        <FormSection>
          <Text size="sm">
            Every document preference goes back to its default, and the change is saved straight
            away.
          </Text>

          <Notice tone="warning">
            <p>Once confirmed, the following will be reset:</p>

            <ul className={classes.list}>
              <li>Default document language</li>
              <li>Default date format</li>
              <li>Default time zone</li>
              <li>Default signature settings</li>
              <li>Default recipients</li>
              <li>Delegate document ownership</li>
              <li>Allow document rejection</li>
              {showAiFeatures && <li>AI features</li>}
            </ul>
          </Notice>
        </FormSection>
      </Dialog>
    </>
  );
};
