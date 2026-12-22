import { Button } from "@graffiti/ui/primitives/button";
import { ConfirmDialog } from "@graffiti/ui/primitives/confirm-dialog";
import { Notice } from "@graffiti/ui/primitives/notice";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";

import classes from "./dialogs.module.css";

export type BrandingPreferencesResetDialogProps = {
  hasAdvancedBranding: boolean;
  isSubmitting: boolean;
  onReset: () => Promise<void>;
  trigger?: React.ReactNode;
};

export const BrandingPreferencesResetDialog = ({
  hasAdvancedBranding,
  isSubmitting,
  onReset,
  trigger,
}: BrandingPreferencesResetDialogProps) => {
  const resetToDefaults = async () => {
    try {
      await onReset();
    } catch {
      // The submit handler also shows its own error.
      return `The branding preferences weren't reset. Please try again.`;
    }
  };

  return (
    <ConfirmDialog
      trigger={
        trigger ?? (
          <Button variant="destructive" type="button" size="sm" disabled={isSubmitting}>
            Reset to defaults
          </Button>
        )
      }
      icon={ArrowCounterClockwiseIcon}
      title="Reset branding preferences?"
      action="Reset"
      onConfirm={resetToDefaults}
    >
      <p>
        Every branding preference goes back to its default, and the change is saved straight away.
      </p>

      <Notice tone="warning">
        <p>Once confirmed, the following will be reset:</p>

        <ul className={classes.list}>
          <li>Custom branding enabled setting</li>
          <li>Branding logo</li>
          <li>Brand website and brand details</li>
          <li>Brand colours, including background, foreground, primary, and border colours</li>

          {hasAdvancedBranding && (
            <>
              <li>Border radius</li>
              <li>Custom CSS</li>
            </>
          )}
        </ul>
      </Notice>
    </ConfirmDialog>
  );
};
