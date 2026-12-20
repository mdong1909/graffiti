import { ORGANISATION_MEMBER_ROLE_MAP } from '@documenso/lib/constants/organisations-translations';
import { formatAvatarUrl } from '@documenso/lib/utils/avatars';
import { trpc } from '@documenso/trpc/react';
import { Alert } from '@documenso/ui/primitives/alert';
import { AvatarWithText } from '@documenso/ui/primitives/avatar';
import { Button } from '@documenso/ui/primitives/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@documenso/ui/primitives/dialog';
import { useToast } from '@documenso/ui/primitives/use-toast';
import type { OrganisationMemberRole } from '@prisma/client';
import { useState } from 'react';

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

  const { mutateAsync: leaveOrganisation, isPending: isLeavingOrganisation } = trpc.organisation.leave.useMutation({
    onSuccess: () => {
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
  });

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
