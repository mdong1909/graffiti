import type { OrganisationMemberRole } from '@graffiti/db/enums';
import { ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { Alert } from '@graffiti/ui/primitives/alert';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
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

export type OrganisationLeaveDialogProps = {
  organisationId: string;
  organisationName: string;
  organisationAvatarImageId?: string | null;
  role: OrganisationMemberRole;
  trigger?: React.ReactNode;
};

export const OrganisationLeaveDialog = ({
  trigger,
  organisationId,
  organisationName,
  organisationAvatarImageId,
  role,
}: OrganisationLeaveDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const fate = useFateClient();
  const refresh = useRefresh();

  const { mutateAsync: leaveOrganisation, isPending: isLeavingOrganisation } = useAsyncAction(
    async (input: { organisationId: string }) =>
      await unwrapMutation(
        fate.mutations.organisation.leave({
          input,
          view: OrganisationIdView,
        }),
      ),
    {
      onSuccess: async () => {
        await refresh();

        toast({
          title: 'Success',
          description: 'You have successfully left this organisation.',
          duration: 5000,
        });

        setOpen(false);
      },
      onError: () => {
        toast({
          title: 'An unknown error occurred',
          description:
            'We encountered an unknown error while attempting to leave this organisation. Please try again later.',
          variant: 'destructive',
          duration: 10_000,
        });
      },
    },
  );

  return (
    <Dialog open={open} onOpenChange={(value) => !isLeavingOrganisation && setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="destructive">Leave organisation</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">You are about to leave the following organisation.</DialogDescription>
        </DialogHeader>

        <Alert variant="neutral" padding="tight">
          <AvatarWithText
            avatarClass="h-12 w-12"
            avatarSrc={formatAvatarUrl(organisationAvatarImageId)}
            avatarFallback={organisationName.slice(0, 1).toUpperCase()}
            primaryText={organisationName}
            secondaryText={ORGANISATION_MEMBER_ROLE_MAP[role]}
          />
        </Alert>

        <fieldset disabled={isLeavingOrganisation}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="destructive"
              loading={isLeavingOrganisation}
              onClick={async () => leaveOrganisation({ organisationId })}
            >
              Leave
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
