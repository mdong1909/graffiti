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
import { useFateClient, view } from 'react-fate';

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useCurrentTeam } from '~/providers/team';

import type { EnvelopeItem } from '../../server/fate/server';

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
  const { toast } = useToast();
  const fate = useFateClient();
  const team = useCurrentTeam();

  const deleteEnvelopeItem = async () => {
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
      return 'We encountered an unknown error while attempting to remove this envelope item. Please try again later.';
    }

    toast({
      title: 'Success',
      description: 'You have successfully removed this envelope item.',
      duration: 5000,
    });

    onDelete?.(envelopeItemId);
  };

  if (!canItemBeDeleted) {
    return (
      <Dialog>
        <DialogTrigger asChild>{trigger}</DialogTrigger>

        <DialogContent position="center">
          <DialogHeader icon={LockIcon}>
            <DialogTitle>This item cannot be deleted</DialogTitle>

            <DialogDescription>
              You cannot delete this item because the document has been sent to recipients.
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
    <ConfirmDialog trigger={trigger} title="Delete this document?" action="Delete" onConfirm={deleteEnvelopeItem}>
      <Text span fw={600}>
        {envelopeItemTitle}
      </Text>{' '}
      and all of its fields will be removed.
    </ConfirmDialog>
  );
};

const DeletedEnvelopeItemView = view<EnvelopeItem>()({
  id: true,
});
