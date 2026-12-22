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
        the owner. You can switch the account back on from its page.
      </p>

      <p>
        If a document still needs their signature, the documents page will list it so you can put
        someone else in their place.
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
