import { formatAvatarUrl } from '@graffiti/lib/utils/avatars';
import { extractInitials } from '@graffiti/lib/utils/recipient-formatter';
import { canExecuteTeamAction } from '@graffiti/lib/utils/teams';
import { cn } from '@graffiti/ui/lib/utils';
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@graffiti/ui/primitives/dropdown-menu';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { Box, Group, Stack, Text } from '@mantine/core';
import {
  CheckCircleIcon,
  CircleNotchIcon,
  ClockIcon,
  DotsThreeIcon,
  EnvelopeIcon,
  PencilSimpleIcon,
  XIcon,
} from '@phosphor-icons/react';
import { useState } from 'react';
import { useFateClient } from 'react-fate';
import { match, P } from 'ts-pattern';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import { TeamIdView } from '~/client/team/views';
import { TeamDeleteDialog } from '~/components/dialogs/team-delete-dialog';
import { TeamEmailAddDialog } from '~/components/dialogs/team-email-add-dialog';
import { TeamEmailDeleteDialog } from '~/components/dialogs/team-email-delete-dialog';
import { TeamEmailUpdateDialog } from '~/components/dialogs/team-email-update-dialog';
import { AvatarImageForm } from '~/components/forms/avatar-image';
import { TeamUpdateForm } from '~/components/forms/team-update-form';
import { SettingsHeader } from '~/components/general/settings-header';
import { SettingsActionAlert } from '~/components/pages/settings/settings-action-alert';
import { useCurrentTeam } from '~/providers/team';
import type { Props } from './index.server';
import pageClasses from '~/components/pages/page.module.css';
import actionAlertClasses from '~/components/pages/settings/settings-action-alert.module.css';
import classes from '~/components/pages/team/team-settings.module.css';

export default function TeamsSettingsPage({ teamEmail, emailVerification }: Props) {
  const { toast } = useToast();

  const team = useCurrentTeam();

  const fate = useFateClient();
  const [isResendingEmailVerification, setIsResendingEmailVerification] = useState(false);

  const resendEmailVerification = async ({ teamId }: { teamId: number }) => {
    setIsResendingEmailVerification(true);

    try {
      await unwrapMutation(
        fate.mutations.teamEmail.resendVerification({
          input: {
            teamId,
          },
          view: TeamIdView,
        }),
      );

      toast({
        title: 'Success',
        description: 'Email verification has been resent',
        duration: 5000,
      });
    } catch {
      toast({
        title: 'Something went wrong',
        description: 'Unable to resend verification at this time. Please try again.',
        variant: 'destructive',
        duration: 10_000,
      });
    } finally {
      setIsResendingEmailVerification(false);
    }
  };

  return (
    <div>
      <SettingsHeader title="General settings" subtitle={`Here you can edit your team's details.`} />

      <Box mb="xl">
        <AvatarImageForm team={team} />
      </Box>

      <TeamUpdateForm teamId={team.id} teamName={team.name} teamUrl={team.url} />

      <Stack component="section" mt="lg" gap="lg">
        {(teamEmail || emailVerification) && (
          <Alert className={actionAlertClasses.root} variant="neutral">
            <AlertTitle>Team email</AlertTitle>

            <AlertDescription>
              You can view documents associated with this email and use this identity when sending documents.
            </AlertDescription>

            <hr className={classes.emailDivider} />

            <Group justify="space-between" wrap="nowrap" pt="md">
              <AvatarWithText
                avatarClass={classes.avatarLarge}
                avatarSrc={formatAvatarUrl(team.avatarImageId)}
                avatarFallback={extractInitials((teamEmail?.name || emailVerification?.name) ?? '')}
                primaryText={<span className={classes.emailName}>{teamEmail?.name || emailVerification?.name}</span>}
                secondaryText={
                  <Text span size="sm">
                    {teamEmail?.email || emailVerification?.email}
                  </Text>
                }
              />

              <Group gap={0} wrap="nowrap" pr="xs">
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
                          (emailVerification) => emailVerification && emailVerification?.expiresAt < new Date(),
                        ),
                      },
                      () => (
                        <>
                          <ClockIcon size={24} className={cn(classes.statusIcon, classes.statusExpired)} />
                          Expired
                        </>
                      ),
                    )
                    .with({ emailVerification: P.not(null) }, () => (
                      <>
                        <ClockIcon size={24} className={cn(classes.statusIcon, classes.statusPending)} />
                        Awaiting email confirmation
                      </>
                    ))
                    .otherwise(() => null)}
                </div>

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
                          <CircleNotchIcon size={24} className={cn(pageClasses.icon, classes.spin)} />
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
              </Group>
            </Group>
          </Alert>
        )}

        {!teamEmail && !emailVerification && (
          <SettingsActionAlert
            title="Team email"
            description={
              <ul className={classes.insideList}>
                <span>View documents associated with this email</span>
              </ul>
            }
            action={<TeamEmailAddDialog teamId={team.id} />}
          />
        )}

        {canExecuteTeamAction('DELETE_TEAM', team.currentTeamRole) && (
          <SettingsActionAlert
            title="Delete team"
            description="This team, and any associated data excluding billing invoices will be permanently deleted."
            action={<TeamDeleteDialog teamId={team.id} teamName={team.name} redirectTo="/" />}
          />
        )}
      </Stack>
    </div>
  );
}
