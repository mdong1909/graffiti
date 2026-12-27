import { ControlNote } from "@graffiti/ui/ControlNote";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { LoadingButton } from "@graffiti/ui/LoadingButton";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { Box, Button, Text } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamEmailIdView } from "~/client/team/views";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import classes from "./teams.module.css";

export type TeamEmailUsageProps = {
  teamEmail: {
    id: number;
    teamName: string;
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
            estateId: teamEmail.id,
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
      label="Estate email"
      actions={
        <>
          <DialogTrigger onOpen={() => !isDeletingTeamEmail && setOpen(true)}>
            <Button color="red" size="xs">
              Revoke access
            </Button>
          </DialogTrigger>
          <Dialog
            opened={open}
            onClose={() => !isDeletingTeamEmail && setOpen(false)}
            size="xs"
            icon={EnvelopeSimpleIcon}
            title="Are you sure?"
            footer={
              <>
                {revokeError && (
                  <Box flex={1}>
                    <ControlNote>{revokeError}</ControlNote>
                  </Box>
                )}
                <Button type="button" variant="default" onClick={() => setOpen(false)}>
                  Cancel
                </Button>
                <LoadingButton
                  type="submit"
                  color="red"
                  loading={isDeletingTeamEmail}
                  loadingLabel="Revoking…"
                  onClick={deleteTeamEmail}
                >
                  Revoke
                </LoadingButton>
              </>
            }
          >
            <FormSection>
              <Text size="sm">
                You are about to revoke access for{" "}
                <Text component="span" inherit fw={600}>
                  {teamEmail.teamName}
                </Text>{" "}
                to use your email.
              </Text>
            </FormSection>
          </Dialog>
        </>
      }
      description={
        <>
          <p>
            Your email is currently being used by{" "}
            <Text component="span" inherit fw={600}>
              {teamEmail.teamName}
            </Text>
            .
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
