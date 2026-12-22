import { Button } from "@graffiti/ui/primitives/button";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { Box, Text } from "@mantine/core";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamEmailIdView } from "~/client/team/views";

import classes from "./teams.module.css";

export type TeamEmailUsageProps = {
  teamEmail: {
    id: number;
    teamName: string;
    teamUrl: string;
  };
  onRevoked: () => void;
};

export const TeamEmailUsage = ({ teamEmail, onRevoked }: TeamEmailUsageProps) => {
  const [open, setOpen] = useState(false);

  const fate = useFateClient();
  const [isDeletingTeamEmail, setIsDeletingTeamEmail] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const deleteTeamEmail = async () => {
    setIsDeletingTeamEmail(true);
    setRevokeError(null);

    try {
      await unwrapMutation(
        fate.mutations.teamEmail.delete({
          input: {
            teamId: teamEmail.id,
          },
          view: TeamEmailIdView,
        }),
      );

      onRevoked();
    } catch {
      setRevokeError(
        "We encountered an unknown error while attempting to revoke access. Please try again or contact support.",
      );
    } finally {
      setIsDeletingTeamEmail(false);
    }
  };

  return (
    <SettingsRow
      tone="danger"
      label="Team Email"
      actions={
        <Dialog open={open} onOpenChange={(value) => !isDeletingTeamEmail && setOpen(value)}>
          <DialogTrigger asChild>
            <Button variant="destructive">Revoke access</Button>
          </DialogTrigger>
          <DialogContent position="center">
            <DialogHeader>
              <DialogTitle>Are you sure?</DialogTitle>
              <DialogDescription className={classes.dialogDescription}>
                You are about to revoke access for team{" "}
                <Text component="span" inherit fw={600}>
                  {teamEmail.teamName}
                </Text>{" "}
                ({teamEmail.teamUrl}) to use your email.
              </DialogDescription>
            </DialogHeader>
            <fieldset disabled={isDeletingTeamEmail}>
              <DialogFooter>
                {revokeError && (
                  <Box flex={1}>
                    <ControlNote>{revokeError}</ControlNote>
                  </Box>
                )}

                <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="destructive"
                  loading={isDeletingTeamEmail}
                  onClick={deleteTeamEmail}
                >
                  Revoke
                </Button>
              </DialogFooter>
            </fieldset>
          </DialogContent>
        </Dialog>
      }
      description={
        <>
          <p>
            Your email is currently being used by team{" "}
            <Text component="span" inherit fw={600}>
              {teamEmail.teamName}
            </Text>{" "}
            ({teamEmail.teamUrl}
            ).
          </p>

          <Text inherit>They have permission on your behalf to:</Text>

          <ul className={classes.list}>
            <li>Display your name and email in documents</li>
            <li>View all documents sent to your account</li>
          </ul>
        </>
      }
    />
  );
};
