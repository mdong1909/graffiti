import { TeamMemberRole } from '@graffiti/db/enums';
import { logger } from '@graffiti/lib/utils/logger';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@graffiti/ui/primitives/dialog';
import { useState } from 'react';

import { useUpdateTeamSettings } from '~/client/team/use-team-settings';
import { useCurrentTeam } from '~/providers/team';

type AiFeaturesEnableDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnabled: () => void;
};

export const AiFeaturesEnableDialog = ({ open, onOpenChange, onEnabled }: AiFeaturesEnableDialogProps) => {
  const team = useCurrentTeam();

  const canEnableAiFeatures = team.currentTeamRole === TeamMemberRole.ADMIN;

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
      logger.error({ err: error_ }, 'Failed to enable AI features');
      setError(
        error_ instanceof Error ? error_.message : `We couldn't enable AI features right now. Please try again.`,
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Enable AI features</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-muted-foreground text-sm">
            Turn on AI detection to automatically find recipients and fields in your documents. AI providers do not
            retain your data for training.
          </p>

          <Alert variant="neutral">
            <AlertDescription>
              Your document content will be sent securely to our AI provider solely for detection and will not be stored
              or used for training.
            </AlertDescription>
          </Alert>

          {canEnableAiFeatures ? (
            <p className="text-muted-foreground text-sm">
              You're an admin. You can enable AI features for this team right away. Everyone on the team will see AI
              detection once enabled.
            </p>
          ) : (
            <p className="text-muted-foreground text-sm">
              AI features are disabled for your team. Please ask a team admin to enable them.
            </p>
          )}

          {error ? <p className="text-destructive text-sm">{error}</p> : null}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
            Close
          </Button>

          {canEnableAiFeatures ? (
            <Button type="button" onClick={() => void onEnableClick()} loading={isSubmitting}>
              Enable AI features
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
