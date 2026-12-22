import { logger } from '@graffiti/lib/utils/logger';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@graffiti/ui/primitives/dialog';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminResultView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import classes from './dialogs.module.css';

export type ClaimDeleteDialogProps = {
  claimId: string;
  claimName: string;
  claimLocked: boolean;
  trigger: React.ReactNode;
  onSuccess?: () => Promise<void>;
};

export const ClaimDeleteDialog = ({ claimId, claimName, claimLocked, trigger, onSuccess }: ClaimDeleteDialogProps) => {
  const { toast } = useToast();

  const [open, setOpen] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const fate = useFateClient();

  const deleteClaim = async () => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.subscriptionClaim.delete({
          input: {
            id: claimId,
          },
          view: AdminResultView,
        }),
      );

      await onSuccess?.();

      toast({
        title: 'Subscription claim deleted successfully.',
      });

      setOpen(false);
    } catch (error) {
      logger.error(error);

      toast({
        title: 'Failed to delete subscription claim.',
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger asChild onClick={(e) => e.stopPropagation()}>
        {trigger}
      </DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete Subscription Claim</DialogTitle>
          <DialogDescription>Are you sure you want to delete the following claim?</DialogDescription>
        </DialogHeader>

        <Alert variant="neutral">
          <AlertDescription className={classes.emphasis}>
            {claimLocked ? <>This claim is locked and cannot be deleted.</> : claimName}
          </AlertDescription>
        </Alert>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>

          {!claimLocked && (
            <Button type="submit" variant="destructive" loading={isPending} onClick={deleteClaim}>
              Delete
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
