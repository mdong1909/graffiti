import { ControlNote } from "@graffiti/ui/ControlNote";
import { Group, Button } from "@mantine/core";
import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { AdminTeamView } from "~/client/admin/teams-views";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import classes from "./team-usage-reset-button.module.css";

type TeamUsageResetButtonProps = {
  teamId: number;
  counter: "document" | "email" | "api";
};

export const TeamUsageResetButton = ({ teamId, counter }: TeamUsageResetButtonProps) => {
  const fate = useFateClient();

  const [isPending, setIsPending] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const reset = async () => {
    setIsPending(true);
    setResetError(null);

    try {
      await unwrapMutation(
        fate.mutations.adminTeam.resetMonthlyStat({
          input: {
            teamId,
            counter,
          },
          view: AdminTeamView,
        }),
      );
    } catch {
      setResetError("Failed to reset counter.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <Group gap="xs" wrap="nowrap">
      <ControlNote>{resetError}</ControlNote>

      <Button type="button" variant="default" size="xs" loading={isPending} onClick={reset}>
        <ArrowCounterClockwiseIcon size={14} className={classes.icon} />
        Reset
      </Button>
    </Group>
  );
};
