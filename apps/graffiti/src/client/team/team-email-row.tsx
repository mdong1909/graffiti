import { ControlNote } from "@graffiti/ui/ControlNote";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { ActionIcon, Loader, Menu } from "@mantine/core";
import { DotsThreeIcon, EnvelopeIcon, PencilSimpleIcon, XIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";

import { TeamEmailAddDialog } from "./team-email-add-dialog";
import { TeamEmailDeleteDialog } from "./team-email-delete-dialog";
import { TeamEmailUpdateDialog } from "./team-email-update-dialog";
import { useCurrentTeam } from "./team-provider";
import { TeamIdView } from "./views";

type TeamEmailRowProps = {
  teamEmail: TeamEmail | null;
  emailVerification: EmailVerification | null;
};

/** The team's own address. Its owner has to confirm it by email, so its dialogs save it apart from the page's bar. */
export const TeamEmailRow = ({ teamEmail, emailVerification }: TeamEmailRowProps) => {
  const team = useCurrentTeam();

  const fate = useFateClient();
  const [isEmailUpdateOpen, setIsEmailUpdateOpen] = useState(false);
  const [isEmailDeleteOpen, setIsEmailDeleteOpen] = useState(false);
  const [isResendingEmailVerification, setIsResendingEmailVerification] = useState(false);
  const [resendResult, setResendResult] = useState<"sent" | "failed" | null>(null);

  const resendEmailVerification = async ({ estateId }: { estateId: number }) => {
    setIsResendingEmailVerification(true);
    setResendResult(null);

    try {
      await unwrapMutation(
        fate.mutations.teamEmail.resendVerification({
          input: {
            estateId,
          },
          view: TeamIdView,
        }),
      );

      setResendResult("sent");
    } catch {
      setResendResult("failed");
    } finally {
      setIsResendingEmailVerification(false);
    }
  };

  const address = teamEmail ?? emailVerification;

  return (
    <>
      {teamEmail || emailVerification ? (
        <SettingsRow
          label="Estate email"
          description={DESCRIPTION}
          detail={
            resendResult && (
              <ControlNote tone={resendResult === "sent" ? "positive" : "error"}>
                {resendResult === "sent"
                  ? "Email verification has been resent"
                  : "Unable to resend verification at this time. Please try again."}
              </ControlNote>
            )
          }
          value={address?.email}
          caption={
            <>
              <span>{address?.name}</span>
              <span data-testid="team-email-status">{getStatus(teamEmail, emailVerification)}</span>
            </>
          }
          actions={
            <Menu position="bottom-end">
              <Menu.Target>
                <ActionIcon variant="subtle" color="gray" aria-label="Estate email actions">
                  <DotsThreeIcon size={18} weight="bold" />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                {!teamEmail && emailVerification && (
                  <Menu.Item
                    closeMenuOnClick={false}
                    disabled={isResendingEmailVerification}
                    leftSection={
                      isResendingEmailVerification ? (
                        <Loader size={14} />
                      ) : (
                        <EnvelopeIcon size={14} />
                      )
                    }
                    onClick={() => void resendEmailVerification({ estateId: team.id })}
                  >
                    Resend verification
                  </Menu.Item>
                )}
                {teamEmail && (
                  <Menu.Item
                    leftSection={<PencilSimpleIcon size={14} />}
                    onClick={() => setIsEmailUpdateOpen(true)}
                  >
                    Edit
                  </Menu.Item>
                )}
                <Menu.Item
                  leftSection={<XIcon size={14} />}
                  onClick={() => setIsEmailDeleteOpen(true)}
                >
                  Remove
                </Menu.Item>
              </Menu.Dropdown>
            </Menu>
          }
        />
      ) : (
        <SettingsRow
          label="Estate email"
          description={DESCRIPTION}
          value="No email yet"
          actions={<TeamEmailAddDialog estateId={team.id} />}
        />
      )}

      {teamEmail && (
        <TeamEmailUpdateDialog
          estateId={team.id}
          teamEmail={teamEmail}
          open={isEmailUpdateOpen}
          onOpenChange={setIsEmailUpdateOpen}
        />
      )}
      {(teamEmail || emailVerification) && (
        <TeamEmailDeleteDialog
          team={team}
          teamEmail={teamEmail}
          emailVerification={emailVerification}
          teamName={team.name}
          open={isEmailDeleteOpen}
          onOpenChange={setIsEmailDeleteOpen}
        />
      )}
    </>
  );
};

const getStatus = (teamEmail: TeamEmail | null, emailVerification: EmailVerification | null) => {
  if (teamEmail) {
    return "Active";
  }

  return emailVerification && emailVerification.expiresAt < new Date()
    ? "The link to confirm it has expired"
    : "Awaiting email confirmation";
};

const DESCRIPTION = "Shown to recipients, and used to find the estate’s documents.";

type TeamEmail = {
  email: string;
  name: string;
};

type EmailVerification = TeamEmail & {
  expiresAt: Date;
};
