import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useState } from 'react';
import classes from './dialogs.module.css';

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
  const [open, setOpen] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  const isLoading = isSubmitting || isResetting;

  const handleResetToDefaults = async () => {
    setIsResetting(true);

    try {
      await onReset();
      setOpen(false);
    } catch {
      // The submit handler surfaces its own error toast. Keep the dialog open
      // so the user can retry.
    } finally {
      setIsResetting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isLoading && setOpen(value)}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button variant="destructive" type="button" size="sm" disabled={isLoading}>
            Reset to defaults
          </Button>
        )}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset branding preferences</DialogTitle>

          <DialogDescription>
            This will reset all branding preferences to their default values and save the changes immediately.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="warning">
          <AlertDescription>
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
          </AlertDescription>
        </Alert>

        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary" disabled={isLoading}>
              Cancel
            </Button>
          </DialogClose>

          <Button type="button" variant="destructive" loading={isLoading} onClick={() => void handleResetToDefaults()}>
            Reset to defaults
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
