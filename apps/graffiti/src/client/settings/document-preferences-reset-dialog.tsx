import { Button } from "@graffiti/ui/primitives/button";
import { ConfirmDialog } from "@graffiti/ui/primitives/confirm-dialog";
import { Notice } from "@graffiti/ui/primitives/notice";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";

import classes from "../ui/dialogs.module.css";

export type DocumentPreferencesResetDialogProps = {
  isSubmitting: boolean;
  onReset: () => Promise<void>;
  showAiFeatures?: boolean;
  showDocumentVisibility?: boolean;
};

export const DocumentPreferencesResetDialog = ({
  isSubmitting,
  onReset,
  showAiFeatures = false,
  showDocumentVisibility = false,
}: DocumentPreferencesResetDialogProps) => {
  const resetToDefaults = async () => {
    try {
      await onReset();
    } catch {
      // The submit handler also shows its own error.
      return `The document preferences weren't reset. Please try again.`;
    }
  };

  return (
    <ConfirmDialog
      trigger={
        <Button variant="destructive" type="button" size="sm" disabled={isSubmitting}>
          Reset to defaults
        </Button>
      }
      icon={ArrowCounterClockwiseIcon}
      title="Reset document preferences?"
      action="Reset"
      onConfirm={resetToDefaults}
    >
      <p>
        Every document preference goes back to its default, and the change is saved straight away.
      </p>

      <Notice tone="warning">
        <p>Once confirmed, the following will be reset:</p>

        <ul className={classes.list}>
          {showDocumentVisibility && <li>Default document visibility</li>}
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
    </ConfirmDialog>
  );
};
