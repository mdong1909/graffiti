import { AppError } from '@graffiti/lib/errors/app-error';
import { logger } from '@graffiti/lib/utils/logger';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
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

import { AdminOrganisationView } from '~/client/admin/organisations-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

export type AdminOrganisationMemberDeleteDialogProps = {
  organisationId: string;
  organisationName: string;
  organisationMemberId: string;
  organisationMemberName: string;
  organisationMemberEmail: string;
};

export const AdminOrganisationMemberDeleteDialog = ({
  organisationId,
  organisationName,
  organisationMemberId,
  organisationMemberName,
  organisationMemberEmail,
}: AdminOrganisationMemberDeleteDialogProps) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const [open, setOpen] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const deleteOrganisationMember = async () => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.adminOrganisationMember.delete({
          input: {
            organisationId,
            organisationMemberId,
          },
          view: AdminOrganisationView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Member has been removed from the organisation.',
        duration: 5000,
      });

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      toast({
        title: 'An error occurred',
        description: `We couldn't remove this member. Please try again later.`,
        variant: 'destructive',
        duration: 10_000,
      });
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => !isPending && setOpen(value)}>
      <DialogTrigger asChild>
        <Button variant="destructive">Remove</Button>
      </DialogTrigger>

      <DialogContent>
        <DialogHeader className="space-y-4">
          <DialogTitle>Remove Organisation Member</DialogTitle>

          <Alert variant="destructive">
            <AlertDescription className="selection:bg-red-100">
              This action is not reversible. Please be certain.
            </AlertDescription>
          </Alert>
        </DialogHeader>

        <div>
          <DialogDescription>
            You are about to remove the following user from the organisation{' '}
            <span className="font-semibold">{organisationName}</span>:
          </DialogDescription>

          <Alert className="mt-4" variant="neutral" padding="tight">
            <AvatarWithText
              avatarClass="h-12 w-12"
              avatarFallback={organisationMemberName.slice(0, 1).toUpperCase()}
              primaryText={<span className="font-semibold">{organisationMemberName}</span>}
              secondaryText={organisationMemberEmail}
            />
          </Alert>
        </div>

        <fieldset disabled={isPending}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button type="submit" variant="destructive" loading={isPending} onClick={deleteOrganisationMember}>
              Remove member
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
