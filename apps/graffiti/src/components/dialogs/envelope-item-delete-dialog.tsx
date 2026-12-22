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
import { Notice } from '@graffiti/ui/primitives/notice';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { FileTextIcon } from '@phosphor-icons/react';
import { useState } from 'react';
import { useFateClient, view } from 'react-fate';

import { usePendingAction } from '~/client/envelope/use-pending-action';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';

import type { EnvelopeItem } from '../../server/fate/server';
import classes from './dialogs.module.css';

export type EnvelopeItemDeleteDialogProps = {
  canItemBeDeleted: boolean;
  envelopeId: string;
  envelopeItemId: string;
  envelopeItemTitle: string;
  onDelete?: (envelopeItemId: string) => void;
  trigger?: React.ReactNode;
};

export const EnvelopeItemDeleteDialog = ({
  trigger,
  canItemBeDeleted,
  envelopeId,
  envelopeItemId,
  envelopeItemTitle,
  onDelete,
}: EnvelopeItemDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();
  const fate = useFateClient();
  const team = useCurrentTeam();

  const [deleteEnvelopeItem, isDeleting] = usePendingAction(async () => {
    try {
      await unwrapMutation(
        fate.mutations.envelopeItem.delete({
          input: {
            teamId: team.id,
            envelopeId,
            id: envelopeItemId,
          },
          view: DeletedEnvelopeItemView,
          delete: true,
        }),
      );
    } catch {
      toast({
        title: 'An unknown error occurred',
        description:
          'We encountered an unknown error while attempting to remove this envelope item. Please try again later.',
        variant: 'destructive',
        duration: 10_000,
      });

      return;
    }

    toast({
      title: 'Success',
      description: 'You have successfully removed this envelope item.',
      duration: 5000,
    });

    onDelete?.(envelopeItemId);

    setOpen(false);
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !isDeleting && setOpen(value)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      {canItemBeDeleted ? (
        <DialogContent position="center">
          <DialogHeader>
            <DialogTitle>Are you sure?</DialogTitle>

            <DialogDescription className={classes.spaced}>
              You are about to remove the following document and all associated fields
            </DialogDescription>
          </DialogHeader>

          <Notice tone="neutral" icon={FileTextIcon}>
            <p className={classes.emphasis}>{envelopeItemTitle}</p>
          </Notice>

          <fieldset disabled={isDeleting}>
            <DialogFooter>
              <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>

              <Button
                type="submit"
                variant="destructive"
                loading={isDeleting}
                onClick={async () => await deleteEnvelopeItem()}
              >
                Delete
              </Button>
            </DialogFooter>
          </fieldset>
        </DialogContent>
      ) : (
        <DialogContent position="center">
          <DialogHeader>
            <DialogTitle>This item cannot be deleted</DialogTitle>

            <DialogDescription className={classes.spaced}>
              You cannot delete this item because the document has been sent to recipients.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
};

const DeletedEnvelopeItemView = view<EnvelopeItem>()({
  id: true,
});
