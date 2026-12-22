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
import { Text } from '@mantine/core';
import { useState } from 'react';
import { useFateClient } from 'react-fate';

import { AdminTeamView } from '~/client/admin/teams-views';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import classes from './dialogs.module.css';

export type AdminTeamMemberDeleteDialogProps = {
  teamId: number;
  teamName: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
};

export const AdminTeamMemberDeleteDialog = ({
  teamId,
  teamName,
  memberId,
  memberName,
  memberEmail,
}: AdminTeamMemberDeleteDialogProps) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const [open, setOpen] = useState(false);

  const [isPending, setIsPending] = useState(false);

  const deleteTeamMember = async () => {
    setIsPending(true);

    try {
      await unwrapMutation(
        fate.mutations.adminTeamMember.delete({
          input: {
            teamId,
            memberId,
          },
          view: AdminTeamView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Member has been removed from the team.',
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
        <DialogHeader className={classes.headerLoose}>
          <DialogTitle>Remove Team Member</DialogTitle>

          <Alert variant="destructive">
            <AlertDescription className={classes.dangerSelection}>
              This action is not reversible. Please be certain.
            </AlertDescription>
          </Alert>
        </DialogHeader>

        <div>
          <DialogDescription>
            You are about to remove the following user from the team{' '}
            <Text span fw={600}>
              {teamName}
            </Text>
            :
          </DialogDescription>

          <Alert className={classes.spaced} variant="neutral" padding="tight">
            <AvatarWithText
              avatarClass={classes.avatarLarge}
              avatarFallback={memberName.slice(0, 1).toUpperCase()}
              primaryText={
                <Text span fw={600}>
                  {memberName}
                </Text>
              }
              secondaryText={memberEmail}
            />
          </Alert>
        </div>

        <fieldset disabled={isPending}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Cancel
            </Button>

            <Button type="submit" variant="destructive" loading={isPending} onClick={deleteTeamMember}>
              Remove member
            </Button>
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
