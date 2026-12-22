import { logger } from '@graffiti/lib/utils/logger';
import { Button } from '@graffiti/ui/primitives/button';
import { ConfirmDialog } from '@graffiti/ui/primitives/confirm-dialog';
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
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Text } from '@mantine/core';
import { LockIcon } from '@phosphor-icons/react';
import { useFateClient } from 'react-fate';

import { AdminResultView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

export type ClaimDeleteDialogProps = {
  claimId: string;
  claimName: string;
  claimLocked: boolean;
  trigger: React.ReactNode;
  onSuccess?: () => Promise<void>;
};

export const ClaimDeleteDialog = ({ claimId, claimName, claimLocked, trigger, onSuccess }: ClaimDeleteDialogProps) => {
  const { toast } = useToast();

  const fate = useFateClient();

  const deleteClaim = async () => {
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
    } catch (error) {
      logger.error(error);

      return 'Failed to delete subscription claim.';
    }

    toast({
      title: 'Subscription claim deleted successfully.',
    });
  };

  if (claimLocked) {
    return (
      <Dialog>
        <DialogTrigger asChild>{trigger}</DialogTrigger>

        <DialogContent position="center">
          <DialogHeader icon={LockIcon}>
            <DialogTitle>This claim can't be deleted</DialogTitle>

            <DialogDescription>
              <Text span fw={600}>
                {claimName}
              </Text>{' '}
              is locked.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Close
              </Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <ConfirmDialog trigger={trigger} title="Delete this claim?" action="Delete" onConfirm={deleteClaim}>
      <Text span fw={600}>
        {claimName}
      </Text>{' '}
      will be deleted.
    </ConfirmDialog>
  );
};
