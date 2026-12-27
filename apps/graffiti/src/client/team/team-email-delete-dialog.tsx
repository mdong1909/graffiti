import type { EstateEmailVerification } from "@db/types";
import { usePendingAction } from "@graffiti/client/loading/usePendingAction.ts";
import type { Estate, EstateEmail } from "@graffiti/shared/records/rows.ts";
import { formatAvatarUrl } from "@graffiti/shared/utils/avatars.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { Paper, Text, Button } from "@mantine/core";
import { useUncontrolled } from "@mantine/hooks";
import { TrashIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useEffect } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamEmailIdView, TeamIdView } from "~/client/team/views";
import { AvatarWithText } from "~/client/ui/avatar-with-text";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "../ui/dialogs.module.css";

export type TeamEmailDeleteDialogProps = {
  trigger?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  teamName: string;
  team: Pick<Estate, "id" | "avatarImageId" | "name">;
  teamEmail: Pick<EstateEmail, "email" | "name"> | null;
  emailVerification: Pick<EstateEmailVerification, "email" | "name" | "expiresAt"> | null;
};

export const TeamEmailDeleteDialog = ({
  trigger,
  open,
  onOpenChange,
  teamName,
  team,
  teamEmail,
  emailVerification,
}: TeamEmailDeleteDialogProps) => {
  const router = useRouter();

  const [isOpen, setIsOpen, isControlled] = useUncontrolled({
    value: open,
    defaultValue: false,
    onChange: onOpenChange,
  });

  const fate = useFateClient();

  const deleteTeamEmail = async () => {
    try {
      await unwrapMutation(
        fate.mutations.teamEmail.delete({
          input: {
            estateId: team.id,
          },
          view: TeamEmailIdView,
        }),
      );
    } catch {
      return "Unable to remove estate email at this time. Please try again.";
    }
  };

  const deleteTeamEmailVerification = async () => {
    try {
      await unwrapMutation(
        fate.mutations.teamEmail.deleteVerification({
          input: {
            estateId: team.id,
          },
          view: TeamIdView,
        }),
      );
    } catch {
      return "Unable to remove email verification at this time. Please try again.";
    }
  };

  const onRemove = async () => {
    if (teamEmail) {
      const error = await deleteTeamEmail();

      if (error) {
        return error;
      }
    }

    if (emailVerification) {
      const error = await deleteTeamEmailVerification();

      if (error) {
        return error;
      }
    }

    await router.refresh();
  };

  const confirm = usePendingAction(async () => {
    const message = await onRemove();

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
        {trigger ?? (isControlled ? null : <Button color="red">Remove estate email</Button>)}
      </DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => !confirm.pending && setIsOpen(false)}
        size="xs"
        icon={TrashIcon}
        title="Remove estate email?"
        error={confirm.error}
        footer={
          <>
            <Button variant="default" disabled={confirm.pending} onClick={() => setIsOpen(false)}>
              Cancel
            </Button>
            <LoadingButton
              color="red"
              loading={confirm.pending}
              loadingLabel="Removing…"
              onClick={() => confirm.run()}
            >
              Remove
            </LoadingButton>
          </>
        }
      >
        <FormSection>
          <Text size="sm">
            This email will be removed from{" "}
            <Text span fw={600}>
              {teamName}
            </Text>
            .
          </Text>

          <Paper withBorder radius="lg" p="sm">
            <AvatarWithText
              avatarClass={classes.avatarLarge}
              avatarSrc={formatAvatarUrl(team.avatarImageId)}
              avatarName={teamEmail?.name || emailVerification?.name || teamName}
              primaryText={
                <Text span fw={600} size="sm">
                  {teamEmail?.name || emailVerification?.name}
                </Text>
              }
              secondaryText={
                <Text span size="sm">
                  {teamEmail?.email || emailVerification?.email}
                </Text>
              }
            />
          </Paper>
        </FormSection>
      </Dialog>
    </>
  );
};
