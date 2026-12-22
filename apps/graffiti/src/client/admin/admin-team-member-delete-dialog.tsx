import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { AvatarWithText } from "@graffiti/ui/primitives/avatar";
import { Button } from "@graffiti/ui/primitives/button";
import { ConfirmDialog } from "@graffiti/ui/primitives/confirm-dialog";
import { Paper, Text } from "@mantine/core";
import { useFateClient } from "react-fate";

import { AdminTeamView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "../ui/dialogs.module.css";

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
  const fate = useFateClient();

  const deleteTeamMember = async () => {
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
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      return `We couldn't remove this member. Please try again later.`;
    }
  };

  return (
    <ConfirmDialog
      trigger={<Button variant="destructive">Remove</Button>}
      title="Remove team member?"
      action="Remove"
      onConfirm={deleteTeamMember}
    >
      <p>
        They will be removed from{" "}
        <Text span fw={600}>
          {teamName}
        </Text>
        . This can't be undone.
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
