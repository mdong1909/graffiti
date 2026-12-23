import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { Notice } from "@graffiti/ui/Notice";
import { Stack, Text, Button } from "@mantine/core";
import { SparkleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { useCurrentTeam } from "~/client/team/team-provider";
import { useUpdateTeamSettings } from "~/client/team/use-team-settings";

type AiFeaturesEnableDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnabled: () => void;
};

export const AiFeaturesEnableDialog = ({
  open,
  onOpenChange,
  onEnabled,
}: AiFeaturesEnableDialogProps) => {
  const team = useCurrentTeam();

  const canEnableAiFeatures = hasPermission(team.currentTeamRole, "estate.manage");

  const [error, setError] = useState<string | null>(null);

  const updateTeamSettings = useUpdateTeamSettings();
  const [isUpdatingTeamSettings, setIsUpdatingTeamSettings] = useState(false);
  const isSubmitting = isUpdatingTeamSettings;

  const onEnableClick = async () => {
    if (!canEnableAiFeatures) {
      return;
    }

    setError(null);

    try {
      setIsUpdatingTeamSettings(true);

      await updateTeamSettings({
        teamId: team.id,
        data: {
          aiFeaturesEnabled: true,
        },
      }).finally(() => setIsUpdatingTeamSettings(false));

      onEnabled();
      onOpenChange(false);
    } catch (error_) {
      logger.error({ err: error_ }, "Failed to enable AI features");
      setError(
        error_ instanceof Error
          ? error_.message
          : `We couldn't enable AI features right now. Please try again.`,
      );
    }
  };

  return (
    <Dialog
      opened={open}
      onClose={() => onOpenChange(false)}
      icon={SparkleIcon}
      title="Enable AI features"
      footer={
        <>
          <Button type="button" variant="subtle" color="gray" onClick={() => onOpenChange(false)}>
            Close
          </Button>
          {canEnableAiFeatures ? (
            <Button type="button" onClick={() => void onEnableClick()} loading={isSubmitting}>
              Enable AI features
            </Button>
          ) : null}
        </>
      }
    >
      <FormSection>
        <Stack gap="md">
          <Text c="dimmed" size="sm">
            Turn on AI detection to automatically find recipients and fields in your documents. AI
            providers do not retain your data for training.
          </Text>

          <Notice tone="neutral">
            Your document content will be sent securely to our AI provider solely for detection and
            will not be stored or used for training.
          </Notice>

          {canEnableAiFeatures ? (
            <Text c="dimmed" size="sm">
              You're an admin. You can enable AI features for this team right away. Everyone on the
              team will see AI detection once enabled.
            </Text>
          ) : (
            <Text c="dimmed" size="sm">
              AI features are disabled for your team. Please ask a team admin to enable them.
            </Text>
          )}

          {error ? (
            <Text c="red" size="sm">
              {error}
            </Text>
          ) : null}
        </Stack>
      </FormSection>
    </Dialog>
  );
};
