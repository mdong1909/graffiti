import { AvatarWithText } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import { ConfirmDialog } from "@graffiti/ui/primitives/confirm-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { Paper, Text } from "@mantine/core";
import { LockIcon } from "@phosphor-icons/react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { TeamIdView } from "~/client/team/views";

import classes from "../ui/dialogs.module.css";

/**
 * The reason a team member cannot be removed from the team. When set, the delete
 * dialog explains the reason instead of offering a confirm button.
 */
export type TeamMemberDeleteDisableReason = "TEAM_OWNER" | "SELF" | "HIGHER_ROLE";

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
  const fate = useFateClient();

  const triggerElement = trigger ?? <Button variant="secondary">Remove team member</Button>;

  const deleteTeamMember = async () => {
    try {
      await unwrapMutation(
        fate.mutations.team.deleteMembers({
          input: {
            teamId,
            memberIds: [memberId],
          },
          view: TeamIdView,
        }),
      );
    } catch {
      return "We encountered an unknown error while attempting to remove this user. Please try again later.";
    }

    notifyTeamDataChanged();
  };

  if (disableReason) {
    return (
      <Dialog>
        <DialogTrigger asChild>{triggerElement}</DialogTrigger>

        <DialogContent position="center">
          <DialogHeader icon={LockIcon}>
            <DialogTitle>This member can't be removed</DialogTitle>

            <DialogDescription>
              {match(disableReason)
                .with("TEAM_OWNER", () => <>You cannot remove the team owner.</>)
                .with("SELF", () => <>You cannot end your own membership.</>)
                .with("HIGHER_ROLE", () => (
                  <>You cannot remove a member with a role higher than your own.</>
                ))
                .exhaustive()}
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
    <ConfirmDialog
      trigger={triggerElement}
      title="End this membership?"
      action="End membership"
      onConfirm={deleteTeamMember}
    >
      <p>
        Their account will be switched off and they will lose access to{" "}
        <Text span fw={600}>
          {teamName}
        </Text>
        . Their name stays on past work, and their drafts and documents still out for signing go to
        the owner. An admin can switch the account back on.
      </p>

      <Paper withBorder radius="lg" p="sm">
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
      </Paper>
    </ConfirmDialog>
  );
};
