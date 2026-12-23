import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Button, Paper, Text } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { TrashIcon } from "@phosphor-icons/react";
import { useEffect } from "react";
import { useFateClient } from "react-fate";
import { match } from "ts-pattern";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { notifyTeamDataChanged } from "~/client/team/team-data-changed";
import { TeamIdView } from "~/client/team/views";
import { AvatarWithText } from "~/client/ui/avatar-with-text";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "../ui/dialogs.module.css";

/**
 * The reason a team member cannot be removed from the team. When set, the delete
 * dialog explains the reason instead of offering a confirm button.
 */
export type TeamMemberDeleteDisableReason = "TEAM_OWNER" | "SELF";

export type TeamMemberDeleteDialogProps = {
  teamId: number;
  teamName: string;
  memberId: string;
  memberName: string;
  memberEmail: string;
  disableReason?: TeamMemberDeleteDisableReason | null;
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

export const TeamMemberDeleteDialog = ({
  trigger,
  open,
  onOpenChange,
  teamId,
  teamName,
  memberId,
  memberName,
  memberEmail,
  disableReason,
}: TeamMemberDeleteDialogProps) => {
  const [isOpen, setIsOpen, isControlled] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });

  const fate = useFateClient();

  const triggerElement =
    trigger ?? (isControlled ? null : <Button variant="default">Remove team member</Button>);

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

  if (disableReason) {
    return (
      <>
        <DialogTrigger onOpen={() => setIsOpen(true)}>{triggerElement}</DialogTrigger>
        <Dialog
          opened={isOpen}
          onClose={() => setIsOpen(false)}
          size="xs"
          icon={TrashIcon}
          title="This member can't be removed"
          footer={
            <Button onClick={() => setIsOpen(false)} type="button" variant="default">
              Close
            </Button>
          }
        >
          <FormSection>
            <Text size="sm">
              {match(disableReason)
                .with("TEAM_OWNER", () => <>You cannot remove the team owner.</>)
                .with("SELF", () => <>You cannot end your own membership.</>)
                .exhaustive()}
            </Text>
          </FormSection>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <DialogTrigger onOpen={() => setIsOpen(true)}>{triggerElement}</DialogTrigger>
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
            to the owner. An admin can switch the account back on.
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
