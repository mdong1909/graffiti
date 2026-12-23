import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button, Paper, Text } from "@mantine/core";
import { TrashIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useFateClient } from "react-fate";

import { AdminTeamView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { AvatarWithText } from "~/client/ui/avatar-with-text";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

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
  const [isOpen, setIsOpen] = useState(false);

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

  const confirm = usePendingAction(async () => {
    const message = await deleteTeamMember();

    if (!message) {
      setIsOpen(false);
    }

    return message;
  });

  const { clearError } = confirm;

  useEffect(() => {
    if (!isOpen) {
      clearError();
    }
  }, [isOpen, clearError]);

  return (
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>
        <Button color="red" size="xs">
          Remove
        </Button>
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => !confirm.pending && setIsOpen(false)}
        size="xs"
        icon={TrashIcon}
        title="End this membership?"
        error={confirm.error}
        footer={
          <>
            <Button variant="default" disabled={confirm.pending} onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <Button color="red" loading={confirm.pending} onClick={() => confirm.run()}>
              End membership
            </Button>
          </>
        }
      >
        <FormSection>
          <Text size="sm">
            Their account will be switched off and they will lose access to{" "}
            <Text span fw={600}>
              {teamName}
            </Text>
            . Their name stays on past work, and their drafts and documents still out for signing go
            to the owner. You can switch the account back on from its page.
          </Text>

          <Text size="sm">
            If a document still needs their signature, the documents page will list it so you can
            put someone else in their place.
          </Text>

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
        </FormSection>
      </Dialog>
    </>
  );
};
