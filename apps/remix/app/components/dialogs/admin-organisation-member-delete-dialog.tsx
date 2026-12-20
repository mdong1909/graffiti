import { AppError } from '@documenso/lib/errors/app-error';
import { logger } from '@documenso/lib/utils/logger';
import { trpc } from '@documenso/trpc/react';
import { Alert, AlertDescription } from '@documenso/ui/primitives/alert';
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
import { useState } from 'react';
import { useNavigate } from 'react-router';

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
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);

  const { mutateAsync: deleteOrganisationMember, isPending } = trpc.admin.organisationMember.delete.useMutation({
    onSuccess: async () => {
      toast({
        title: 'Success',
        description: 'Member has been removed from the organisation.',
        duration: 5000,
      });

      setOpen(false);

      // Refresh the page to show updated data
      await navigate(0);
    },
    onError: (err) => {
      const error = AppError.parseError(err);

      logger.error(error);

      toast({
        title: 'An error occurred',
        description: `We couldn't remove this member. Please try again later.`,
        variant: 'destructive',
        duration: 10_000,
      });
    },
  });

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

            <Button
              type="submit"
              variant="destructive"
              loading={isPending}
              onClick={async () =>
                deleteOrganisationMember({
                  organisationId,
                  organisationMemberId,
                })
              }
            >
              Remove member
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
