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

import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { External2faEndpointView } from '~/client/team/views';
import { useCurrentTeam } from '~/providers/team';

export type External2FAEndpointDeleteDialogProps = {
  trigger: React.ReactNode;
  onDeleted: () => void;
};

export const External2FAEndpointDeleteDialog = ({ trigger, onDeleted }: External2FAEndpointDeleteDialogProps) => {
  const { toast } = useToast();
  const team = useCurrentTeam();
  const fate = useFateClient();

  const [open, setOpen] = useState(false);
  const [isPending, setIsPending] = useState(false);

  const onDelete = async () => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.external2faEndpoint.delete({
          input: {
            teamId: team.id,
          },
          view: External2faEndpointView,
        }),
      );

      onDeleted();

      toast({
        title: 'Endpoint deleted',
      });

      setOpen(false);
    } catch {
      toast({
        title: 'An error occurred',
        description: 'We could not delete the endpoint. Please try again later.',
        variant: 'destructive',
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete external 2FA endpoint</DialogTitle>

          <DialogDescription>
            Recipients who need an external 2FA code won't be able to sign, and you won't be able to send documents that
            require one. A new endpoint gets a new signing secret.
          </DialogDescription>
        </DialogHeader>

        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            Cancel
          </Button>

          <Button type="button" variant="destructive" loading={isPending} onClick={onDelete}>
            Delete
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
