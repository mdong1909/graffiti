import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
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
import { useRefresh } from '~/client/fate/refresh-context';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { useAsyncAction } from '~/client/fate/use-async-action';
import { OrganisationIdView } from '~/client/organisation/views';

export type OrganisationGroupDeleteDialogProps = {
  organisationGroupId: string;
  organisationGroupName: string;
  trigger?: React.ReactNode;
};

export const OrganisationGroupDeleteDialog = ({
  trigger,
  organisationGroupId,
  organisationGroupName,
}: OrganisationGroupDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const organisation = useCurrentOrganisation();

  const fate = useFateClient();
  const refresh = useRefresh();

  const { mutateAsync: deleteGroup, isPending: isDeleting } = useAsyncAction(
    async (input: { organisationId: string; groupId: string }) =>
      await unwrapMutation(
        fate.mutations.organisationGroup.delete({
          input,
          view: OrganisationIdView,
        }),
      ),
    {
      onSuccess: async () => {
        await refresh();

        toast({
          title: 'Success',
          description: 'You have successfully removed this group from the organisation.',
          duration: 5000,
        });

        setOpen(false);
      },
      onError: () => {
        toast({
          title: 'An unknown error occurred',
          description: 'We encountered an unknown error while attempting to remove this group. Please try again later.',
          variant: 'destructive',
          duration: 10_000,
        });
      },
    },
  );

  return (
    <Dialog open={open} onOpenChange={(value) => !isDeleting && setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="secondary">Delete organisation group</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to remove the following group from <span className="font-semibold">{organisation.name}</span>.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="neutral">
          <AlertDescription className="text-center font-semibold">{organisationGroupName}</AlertDescription>
        </Alert>

        <fieldset disabled={isDeleting}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="destructive"
              loading={isDeleting}
              onClick={async () =>
                deleteGroup({
                  organisationId: organisation.id,
                  groupId: organisationGroupId,
                })
              }
            >
              Delete
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
