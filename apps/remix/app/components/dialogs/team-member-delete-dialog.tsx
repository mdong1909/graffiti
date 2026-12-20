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
import { match } from 'ts-pattern';

/**
 * The reason a team member cannot be removed from the team. When set, the delete
 * dialog explains the reason instead of offering a confirm button.
 */
export type TeamMemberDeleteDisableReason =
  | 'TEAM_OWNER'
  | 'HIGHER_ROLE'
  | 'INHERIT_MEMBER_ENABLED'
  | 'INHERITED_MEMBER';

export type TeamMemberDeleteDialogProps = {
  teamId: number;
  teamName: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
  disableReason?: TeamMemberDeleteDisableReason | null;
  trigger?: React.ReactNode;
};

export const TeamMemberDeleteDialog = ({
  trigger,
  teamId,
  teamName,
  memberId,
  memberName,
  memberEmail,
  disableReason,
}: TeamMemberDeleteDialogProps) => {
  const [open, setOpen] = useState(false);

  const { toast } = useToast();

  const { mutateAsync: deleteTeamMember, isPending: isDeletingTeamMember } = trpc.team.member.delete.useMutation({
    onSuccess: () => {
      toast({
        title: 'Success',
        description: 'You have successfully removed this user from the team.',
        duration: 5000,
      });

      setOpen(false);
    },
    onError: () => {
      toast({
        title: 'An unknown error occurred',
        description: 'We encountered an unknown error while attempting to remove this user. Please try again later.',
        variant: 'destructive',
        duration: 10_000,
      });
    },
  });

  return (
    <Dialog open={open} onOpenChange={(value) => !isDeletingTeamMember && setOpen(value)}>
      <DialogTrigger asChild>{trigger ?? <Button variant="secondary">Remove team member</Button>}</DialogTrigger>

      <DialogContent position="center">
        <DialogHeader>
          <DialogTitle>Are you sure?</DialogTitle>

          <DialogDescription className="mt-4">
            You are about to remove the following user from <span className="font-semibold">{teamName}</span>.
          </DialogDescription>
        </DialogHeader>

        {disableReason ? (
          <Alert variant="neutral">
            <AlertDescription>
              {match(disableReason)
                .with('TEAM_OWNER', () => <>You cannot remove the organisation owner from the team.</>)
                .with('HIGHER_ROLE', () => <>You cannot remove a member with a role higher than your own.</>)
                .with('INHERIT_MEMBER_ENABLED', () => (
                  <>You cannot remove members from this team while the inherit member feature is enabled.</>
                ))
                .with('INHERITED_MEMBER', () => (
                  <>This member is inherited from a group and cannot be removed from the team directly.</>
                ))
                .exhaustive()}
            </AlertDescription>
          </Alert>
        ) : (
          <Alert variant="neutral" padding="tight">
            <AvatarWithText
              avatarClass="h-12 w-12"
              avatarFallback={memberName.slice(0, 1).toUpperCase()}
              primaryText={<span className="font-semibold">{memberName}</span>}
              secondaryText={memberEmail}
            />
          </Alert>
        )}

        <fieldset disabled={isDeletingTeamMember}>
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
              Close
            </Button>

            {!disableReason && (
              <Button
                type="submit"
                variant="destructive"
                loading={isDeletingTeamMember}
                onClick={async () => deleteTeamMember({ teamId, memberId })}
              >
                Remove
              </Button>
            )}
          </DialogFooter>
        </fieldset>
      </DialogContent>
    </Dialog>
  );
};
