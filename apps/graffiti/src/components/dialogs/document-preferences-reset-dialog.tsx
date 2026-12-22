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
        <Button variant="destructive" type="button" size="sm" disabled={isLoading}>
          Reset to defaults
        </Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset document preferences</DialogTitle>

          <DialogDescription>
            This will reset all document preferences to their default values and save the changes immediately.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="warning">
          <AlertDescription>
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
