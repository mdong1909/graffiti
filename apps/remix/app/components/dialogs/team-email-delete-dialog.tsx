import { formatAvatarUrl } from '@documenso/lib/utils/avatars';
import { extractInitials } from '@documenso/lib/utils/recipient-formatter';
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
import type { Team, TeamEmail, TeamEmailVerification } from '@prisma/client';
import { useState } from 'react';
import { useRevalidator } from 'react-router';

export type TeamEmailDeleteDialogProps = {
  trigger?: React.ReactNode;
  teamName: string;
  team: Pick<Team, 'id' | 'avatarImageId' | 'name'>;
  teamEmail: Pick<TeamEmail, 'email' | 'name'> | null;
  emailVerification: Pick<TeamEmailVerification, 'email' | 'name' | 'expiresAt'> | null;
};

export const TeamEmailDeleteDialog = ({
  trigger,
  teamName,
  team,
  teamEmail,
  emailVerification,
}: TeamEmailDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();
  const { revalidate } = useRevalidator();

  const { mutateAsync: deleteTeamEmail, isPending: isDeletingTeamEmail } = trpc.team.email.delete.useMutation({
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'Team email has been removed',
        duration: 5000,
      });
    },
    onError: () => {
      toast({
        title: 'Something went wrong',
        description: 'Unable to remove team email at this time. Please try again.',
        variant: 'destructive',
        duration: 10_000,
      });
    },
  });

  const { mutateAsync: deleteTeamEmailVerification, isPending: isDeletingTeamEmailVerification } =
    trpc.team.email.verification.delete.useMutation({
      onSuccess: () => {
        toast({
          title: 'Success',
          description: 'Email verification has been removed',
          duration: 5000,
        });
      },
      onError: () => {
        toast({
          title: 'Something went wrong',
          description: 'Unable to remove email verification at this time. Please try again.',
          variant: 'destructive',
          duration: 10_000,
        });
      },
    });

  const onRemove = async () => {
    if (teamEmail) {
      await deleteTeamEmail({ teamId: team.id });
    }

    if (emailVerification) {
      await deleteTeamEmailVerification({ teamId: team.id });
    }

    await revalidate();
  };

  return (
    <Dialog open={open} onOpenChange={(value) => setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="destructive">Remove team email</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to delete the following team email from <span className="font-semibold">{teamName}</span>.
          </DialogDescription>
        </DialogHeader>

        <Alert variant="neutral" padding="tight">
          <AvatarWithText
            avatarClass="h-12 w-12"
            avatarSrc={formatAvatarUrl(team.avatarImageId)}
            avatarFallback={extractInitials((teamEmail?.name || emailVerification?.name) ?? '')}
            primaryText={
              <span className="font-semibold text-foreground/80 text-sm">
                {teamEmail?.name || emailVerification?.name}
              </span>
            }
            secondaryText={<span className="text-sm">{teamEmail?.email || emailVerification?.email}</span>}
          />
        </Alert>

        <fieldset disabled={isDeletingTeamEmail || isDeletingTeamEmailVerification}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button
              type="submit"
              variant="destructive"
              loading={isDeletingTeamEmail || isDeletingTeamEmailVerification}
              onClick={async () => onRemove()}
            >
              Remove
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
