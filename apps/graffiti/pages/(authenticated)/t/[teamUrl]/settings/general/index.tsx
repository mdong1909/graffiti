import { canExecuteTeamAction } from "@graffiti/shared/utils/teams.ts";
import { cn } from "@graffiti/ui/lib/utils";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@graffiti/ui/primitives/dropdown-menu";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { SettingsRow } from "@graffiti/ui/primitives/settings-row";
import { Stack } from "@mantine/core";
import {
  CheckCircleIcon,
  CircleNotchIcon,
  ClockIcon,
  DotsThreeIcon,
  EnvelopeIcon,
  PencilSimpleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useState } from "react";
import { useFateClient } from "react-fate";
import { match, P } from "ts-pattern";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { TeamIdView } from "~/client/team/views";
import { TeamDeleteDialog } from "~/components/dialogs/team-delete-dialog";
import { TeamEmailAddDialog } from "~/components/dialogs/team-email-add-dialog";
import { TeamEmailDeleteDialog } from "~/components/dialogs/team-email-delete-dialog";
import { TeamEmailUpdateDialog } from "~/components/dialogs/team-email-update-dialog";
import { AvatarImageForm } from "~/components/forms/avatar-image";
import { TeamUpdateForm } from "~/components/forms/team-update-form";
import { SettingsHeader } from "~/components/general/settings-header";
import { useCurrentTeam } from "~/providers/team";

import type { Props } from "./index.server";

import pageClasses from "~/components/pages/page.module.css";
import classes from "~/components/pages/team/team-settings.module.css";

export default function TeamsSettingsPage({ teamEmail, emailVerification }: Props) {
  const team = useCurrentTeam();

  const fate = useFateClient();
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
            <TeamUpdateForm teamId={team.id} teamName={team.name} teamUrl={team.url} />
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
                          className={cn(classes.statusIcon, classes.statusActive)}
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
                            className={cn(classes.statusIcon, classes.statusExpired)}
                          />
                          Expired
                        </>
                      ),
                    )
                    .with({ emailVerification: P.not(null) }, () => (
                      <>
                        <ClockIcon
                          size={24}
                          className={cn(classes.statusIcon, classes.statusPending)}
                        />
                        Awaiting email confirmation
                      </>
                    ))
                    .otherwise(() => null)}
                </div>
              }
              actions={
                <DropdownMenu>
                  <DropdownMenuTrigger>
                    <DotsThreeIcon size={24} className={classes.moreIcon} />
                  </DropdownMenuTrigger>

                  <DropdownMenuContent className={classes.emailMenu} align="start" forceMount>
                    {!teamEmail && emailVerification && (
                      <DropdownMenuItem
                        disabled={isResendingEmailVerification}
                        onClick={(e) => {
                          e.preventDefault();
                          void resendEmailVerification({ teamId: team.id });
                        }}
                      >
                        {isResendingEmailVerification ? (
                          <CircleNotchIcon
                            size={24}
                            className={cn(pageClasses.icon, classes.spin)}
                          />
                        ) : (
                          <EnvelopeIcon size={24} className={pageClasses.icon} />
                        )}
                        Resend verification
                      </DropdownMenuItem>
                    )}

                    {teamEmail && (
                      <TeamEmailUpdateDialog
                        teamId={team.id}
                        teamEmail={teamEmail}
                        trigger={
                          <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                            <PencilSimpleIcon size={24} className={pageClasses.icon} />
                            Edit
                          </DropdownMenuItem>
                        }
                      />
                    )}

                    <TeamEmailDeleteDialog
                      team={team}
                      teamEmail={teamEmail}
                      emailVerification={emailVerification}
                      teamName={team.name}
                      trigger={
                        <DropdownMenuItem onSelect={(e) => e.preventDefault()}>
                          <XIcon size={24} className={pageClasses.icon} />
                          Remove
                        </DropdownMenuItem>
                      }
                    />
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
          ) : (
            <SettingsRow
              label="No team email"
              description="Add an email to view the documents sent to it."
              actions={<TeamEmailAddDialog teamId={team.id} />}
            />
          )}
        </Section>

        {canExecuteTeamAction("DELETE_TEAM", team.currentTeamRole) && (
          <Section title="Team" card>
            <SettingsRow
              tone="danger"
              label="Delete team"
              description="This team, and any associated data excluding billing invoices will be permanently deleted."
              actions={<TeamDeleteDialog teamId={team.id} teamName={team.name} redirectTo="/" />}
            />
          </Section>
        )}
      </Sections>
    </div>
  );
}
