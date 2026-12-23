import { ControlNote } from "@graffiti/ui/ControlNote";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { SettingsRow } from "@graffiti/ui/SettingsRow";
import { ActionIcon, Loader, Menu, Stack } from "@mantine/core";
import {
  CheckCircleIcon,
  ClockIcon,
  DotsThreeIcon,
  EnvelopeIcon,
  PencilSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { clsx } from "clsx";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { P, match } from "ts-pattern";

import { AvatarImageForm } from "~/client/account/avatar-image";
import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { SettingsHeader } from "~/client/settings/settings-header";
import { TeamEmailAddDialog } from "~/client/team/team-email-add-dialog";
import { TeamEmailDeleteDialog } from "~/client/team/team-email-delete-dialog";
import { TeamEmailUpdateDialog } from "~/client/team/team-email-update-dialog";
import { useCurrentTeam } from "~/client/team/team-provider";
import { TeamUpdateForm } from "~/client/team/team-update-form";
import { TeamIdView } from "~/client/team/views";

import type { Props } from "./index.server";

import classes from "~/client/team/team-settings.module.css";

export default function TeamsSettingsPage({ teamEmail, emailVerification }: Props) {
  const team = useCurrentTeam();

  const fate = useFateClient();
  const [isEmailUpdateOpen, setIsEmailUpdateOpen] = useState(false);
  const [isEmailDeleteOpen, setIsEmailDeleteOpen] = useState(false);
  const [isResendingEmailVerification, setIsResendingEmailVerification] = useState(false);
  const [resendResult, setResendResult] = useState<"sent" | "failed" | null>(null);

  const resendEmailVerification = async ({ teamId }: { teamId: number }) => {
    setIsResendingEmailVerification(true);
    setResendResult(null);

    try {
      await unwrapMutation(
        fate.mutations.teamEmail.resendVerification({
          input: {
            teamId,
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

  return (
    <div>
      <SettingsHeader
        title="General settings"
        subtitle={`Here you can edit your team's details.`}
      />

      <Sections>
        <Section title="Details">
          <Stack gap="xl">
            <AvatarImageForm team={team} />
            <TeamUpdateForm teamId={team.id} teamName={team.name} />
          </Stack>
        </Section>

        <Section
          title="Team email"
          description="View documents associated with this email and use this identity when sending documents."
          card
        >
          {teamEmail || emailVerification ? (
            <SettingsRow
              label={teamEmail?.name || emailVerification?.name}
              description={teamEmail?.email || emailVerification?.email}
              detail={
                resendResult && (
                  <ControlNote tone={resendResult === "sent" ? "positive" : "error"}>
                    {resendResult === "sent"
                      ? "Email verification has been resent"
                      : "Unable to resend verification at this time. Please try again."}
                  </ControlNote>
                )
              }
              value={
                <div className={classes.emailStatus}>
                  {match({
                    teamEmail,
                    emailVerification,
                  })
                    .with({ teamEmail: P.not(null) }, () => (
                      <>
                        <CheckCircleIcon
                          size={24}
                          weight="fill"
                          className={clsx(classes.statusIcon, classes.statusActive)}
                        />
                        Active
                      </>
                    ))
                    .with(
                      {
                        emailVerification: P.when(
                          (emailVerification) =>
                            emailVerification && emailVerification?.expiresAt < new Date(),
                        ),
                      },
                      () => (
                        <>
                          <ClockIcon
                            size={24}
                            className={clsx(classes.statusIcon, classes.statusExpired)}
                          />
                          Expired
                        </>
                      ),
                    )
                    .with({ emailVerification: P.not(null) }, () => (
                      <>
                        <ClockIcon
                          size={24}
                          className={clsx(classes.statusIcon, classes.statusPending)}
                        />
                        Awaiting email confirmation
                      </>
                    ))
                    .otherwise(() => null)}
                </div>
              }
              actions={
                <Menu position="bottom-end">
                  <Menu.Target>
                    <ActionIcon variant="subtle" color="gray" aria-label="Team email actions">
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
                        onClick={() => void resendEmailVerification({ teamId: team.id })}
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
              label="No team email"
              description="Add an email to view the documents sent to it."
              actions={<TeamEmailAddDialog teamId={team.id} />}
            />
          )}

          {teamEmail && (
            <TeamEmailUpdateDialog
              teamId={team.id}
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
        </Section>
      </Sections>
    </div>
  );
}
