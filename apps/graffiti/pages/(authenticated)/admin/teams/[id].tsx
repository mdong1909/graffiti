import { TeamType } from '@graffiti/db/enums';
import { IS_GRAFFITI_CLOUD, getAppUrl } from '@graffiti/lib/constants/app';
import { TEAM_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/teams-translations';
import { AppError } from '@graffiti/lib/errors/app-error';
import { ZAdminTeamDataSchema } from '@graffiti/lib/types/admin/team';
import type { TAdminTeamData } from '@graffiti/lib/types/admin/team';
import { SUBSCRIPTION_CLAIM_FEATURE_FLAGS } from '@graffiti/lib/types/subscription';
import { formatDate } from '@graffiti/lib/utils/format-date';
import { logger } from '@graffiti/lib/utils/logger';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@graffiti/ui/primitives/accordion';
import { Badge } from '@graffiti/ui/primitives/badge';
import { Button } from '@graffiti/ui/primitives/button';
import { Checkbox } from '@graffiti/ui/primitives/checkbox';
import { DataTable } from '@graffiti/ui/primitives/data-table';
import type { DataTableColumnDef } from '@graffiti/ui/primitives/data-table';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@graffiti/ui/primitives/tooltip';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { Box, Group, Stack, Text } from '@mantine/core';
import { Link } from '@void/react';
import { CopyIcon, InfoIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useFateClient, useListView, useView, useViews } from 'react-fate';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';
import { z } from 'zod';

import {
  AdminTeamInviteListView,
  AdminTeamInviteView,
  AdminTeamMemberListView,
  AdminTeamMemberView,
  AdminTeamUpdateView,
  AdminTeamView,
  adminTeamRequest,
  parseAdminTeamJson,
} from '~/client/admin/teams-views';
import type { TAdminTeamClaim } from '~/client/admin/teams-views';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminTeamDeleteDialog } from '~/components/dialogs/admin-team-delete-dialog';
import { AdminTeamMemberDeleteDialog } from '~/components/dialogs/admin-team-member-delete-dialog';
import { AdminTeamMemberUpdateDialog } from '~/components/dialogs/admin-team-member-update-dialog';
import { DetailsCard, DetailsValue } from '~/components/general/admin-details';
import { AdminGlobalSettingsSection } from '~/components/general/admin-global-settings-section';
import { AdminTagsSection } from '~/components/general/admin-tags-section';
import { ClaimLimitFields } from '~/components/general/claim-limit-fields';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { SettingsHeader } from '~/components/general/settings-header';
import { TeamUsagePanel } from '~/components/general/team-usage-panel';
import { SettingsActionAlert } from '~/components/pages/settings/settings-action-alert';
import classes from '~/components/pages/admin/admin-pages.module.css';

import type { Props } from './[id].server';

export default function AdminTeamPage({ teamId, ...page }: Props) {
  if (!Number.isFinite(teamId) || teamId <= 0) {
    return <TeamNotFound />;
  }

  return (
    <AppFatePage {...page} record={teamId}>
      {(mode) => <AdminTeamContent teamId={teamId} mode={mode} />}
    </AppFatePage>
  );
}

const AdminTeamContent = ({ teamId, mode }: { teamId: number; mode: FatePageMode }) => {
  const { toast } = useToast();

  const { adminTeam: teamRef } = usePageRequest(adminTeamRequest(teamId), { mode });
  const teamView = useView(AdminTeamView, teamRef);

  const [memberItems = []] = useListView(AdminTeamMemberListView, teamView?.members);
  const members = useViews(
    AdminTeamMemberView,
    memberItems.map(({ node }) => node),
  );

  const [inviteItems = []] = useListView(AdminTeamInviteListView, teamView?.pendingInvites);
  const pendingInvites = useViews(
    AdminTeamInviteView,
    inviteItems.map(({ node }) => node),
  );

  const team = useMemo(
    () =>
      teamView && {
        id: teamView.id,
        name: teamView.name,
        url: teamView.url,
        type: teamView.type,
        ownerUserId: teamView.ownerUserId,
        createdAt: teamView.createdAt,
        teamEmail: teamView.teamEmail,
        teamEmailName: teamView.teamEmailName,
        ...parseAdminTeamJson(teamView),
      },
    [teamView],
  );

  const onCopyToClipboard = async (text: string) => {
    await navigator.clipboard.writeText(text);

    toast({
      title: 'Copied to clipboard',
    });
  };

  const membersColumns = useMemo(() => {
    if (!team) {
      return [];
    }

    return [
      {
        header: 'Member',
        cell: ({ row }) => (
          <Stack gap={4}>
            <Link className={classes.tableLink} href={`/admin/users/${row.original.userId}`}>
              {row.original.userName ?? row.original.userEmail}
            </Link>
            {row.original.userName && (
              <Text c="dimmed" size="xs" ff="monospace">
                {row.original.userEmail}
              </Text>
            )}
          </Stack>
        ),
      },
      {
        header: 'User ID',
        accessorKey: 'userId',
        cell: ({ row }) => (
          <Text span c="dimmed" size="xs" ff="monospace">
            {row.original.userId}
          </Text>
        ),
      },
      {
        header: 'Role',
        cell: ({ row }) => {
          if (row.original.userId === team.ownerUserId) {
            return <Badge>Owner</Badge>;
          }

          return <Badge variant="secondary">{TEAM_MEMBER_ROLE_MAP[row.original.teamRole]}</Badge>;
        },
      },
      {
        header: 'Joined',
        accessorKey: 'createdAt',
        cell: ({ row }) => (
          <Text span c="dimmed" size="xs" ff="monospace" className={classes.noWrap}>
            {formatDate(row.original.createdAt)}
          </Text>
        ),
      },
      {
        header: 'Actions',
        cell: ({ row }) => {
          const isOwner = row.original.userId === team.ownerUserId;

          const memberName = row.original.userName ?? row.original.userEmail;

          return (
            <Group justify="flex-end" gap="xs">
              <AdminTeamMemberUpdateDialog
                trigger={<Button variant="outline">Update role</Button>}
                teamId={team.id}
                teamMember={row.original}
                isOwner={isOwner}
              />

              {!isOwner && (
                <AdminTeamMemberDeleteDialog
                  teamId={team.id}
                  teamName={team.name}
                  memberId={row.original.id}
                  memberName={memberName}
                  memberEmail={row.original.userEmail}
                />
              )}
            </Group>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof members)[number]>>;
  }, [team]);

  const pendingInvitesColumns = useMemo(() => {
    return [
      {
        header: 'Email',
        accessorKey: 'email',
      },
      {
        header: 'Role',
        accessorKey: 'role',
        cell: ({ row }) => TEAM_MEMBER_ROLE_MAP[row.original.role],
      },
      {
        header: 'Invited',
        accessorKey: 'createdAt',
        cell: ({ row }) => formatDate(row.original.createdAt),
      },
    ] satisfies Array<DataTableColumnDef<(typeof pendingInvites)[number]>>;
  }, []);

  if (!team) {
    return <TeamNotFound />;
  }

  return (
    <div>
      <SettingsHeader hideDivider title="Manage team" subtitle={`Manage the ${team.name} team`}>
        <Button variant="outline" asChild>
          <Link href={`/admin/team-insights/${team.id}`}>View insights</Link>
        </Button>
      </SettingsHeader>

      <Box mt="xl" className={classes.panel}>
        <div>
          <Text fw={500} size="sm">
            Team details
          </Text>
          <Text mt={4} c="dimmed" size="sm">
            Key identifiers for this team.
          </Text>
        </div>

        <Box mt="md" className={classes.detailsGrid}>
          <DetailsCard
            label="Team ID"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className={classes.copyButton}
                onClick={() => void onCopyToClipboard(String(team.id))}
                title="Copy team ID"
              >
                <CopyIcon size={16} />
              </Button>
            }
          >
            <DetailsValue isSelectable>{team.id}</DetailsValue>
          </DetailsCard>

          <DetailsCard label="Type">
            <DetailsValue>{team.type === TeamType.PERSONAL ? 'Personal' : 'Team'}</DetailsValue>
          </DetailsCard>

          <DetailsCard label="Created">
            <DetailsValue>{formatDate(team.createdAt)}</DetailsValue>
          </DetailsCard>

          {team.teamEmail && (
            <>
              <DetailsCard label="Team email">
                <DetailsValue isSelectable>{team.teamEmail}</DetailsValue>
              </DetailsCard>

              <DetailsCard label="Team email name">
                <DetailsValue>{team.teamEmailName}</DetailsValue>
              </DetailsCard>
            </>
          )}
        </Box>
      </Box>

      <Box mt="xl">
        <GenericTeamAdminForm team={team} />
      </Box>

      {IS_GRAFFITI_CLOUD() && (
        <AdminTagsSection subject={{ type: 'team', teamId: team.id }} className={classes.tagsSection} />
      )}

      <SettingsHeader
        hideDivider
        title="Team usage"
        subtitle="Current usage against team limits."
        className={classes.usageHeader}
      />

      <TeamUsagePanel
        teamId={team.id}
        monthlyStats={team.monthlyStats}
        teamClaim={team.teamClaim}
        capacityUsage={{
          members: members.length,
        }}
      />

      <Box mt="lg" className={classes.panel}>
        <Accordion type="single" collapsible>
          <AccordionItem value="global-settings" className={classes.accordionItem}>
            <AccordionTrigger className={classes.accordionControl}>
              <Box ta="left">
                <Text fw={600}>Global Settings</Text>
                <Text mt={4} c="dimmed" size="sm">
                  Default settings applied to this team.
                </Text>
              </Box>
            </AccordionTrigger>
            <AccordionContent>
              <Box mt="md">
                <AdminGlobalSettingsSection settings={team.teamGlobalSettings} />
              </Box>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </Box>

      <SettingsHeader
        hideDivider
        title="Manage claims"
        subtitle={`Manage the ${team.name} team limits and features`}
        className={classes.sectionHeader}
      />

      <TeamAdminForm team={team} />

      <Stack mt="4rem" gap="2.5rem">
        <div>
          <Text component="h3" fw={600}>
            Team Members
          </Text>
          <Text mt={4} c="dimmed" size="sm">
            People with access to this team.
          </Text>

          <Box mt="sm">
            <DataTable columns={membersColumns} data={[...members]} />
          </Box>
        </div>

        <div>
          <Text component="h3" fw={600}>
            Pending Invites
          </Text>
          <Text mt={4} c="dimmed" size="sm">
            Invites to this team that have not been answered yet.
          </Text>

          <Box mt="sm">
            <DataTable columns={pendingInvitesColumns} data={[...pendingInvites]} />
          </Box>
        </div>
      </Stack>

      <SettingsHeader
        hideDivider
        title="Danger Zone"
        subtitle="Irreversible actions for this team"
        className={classes.sectionHeader}
      />

      <SettingsActionAlert
        variant="destructive"
        className={classes.dangerAlert}
        title="Delete team"
        description={
          <>
            Permanently delete this team. Documents will be orphaned (not deleted) so they remain accessible via the
            deleted-account service account.
          </>
        }
        action={
          <div>
            <AdminTeamDeleteDialog teamId={team.id} teamName={team.name} />
          </div>
        }
      />
    </div>
  );
};

const TeamNotFound = () => (
  <GenericErrorLayout
    errorCode={404}
    errorCodeMap={{
      404: {
        heading: 'Team not found',
        subHeading: '404 Team not found',
        message: 'The team you are looking for may have been removed, renamed or may have never existed.',
      },
    }}
    primaryButton={
      <Button asChild>
        <Link href="/admin/teams">Go back</Link>
      </Button>
    }
    secondaryButton={null}
  />
);

const ZUpdateGenericTeamDataFormSchema = ZAdminTeamDataSchema.pick({
  name: true,
  url: true,
});

type TUpdateGenericTeamDataFormSchema = z.infer<typeof ZUpdateGenericTeamDataFormSchema>;

type TeamAdminFormOptions = {
  team: {
    id: number;
    name: string;
    url: string;
    teamClaim: TAdminTeamClaim;
  };
};

const GenericTeamAdminForm = ({ team }: TeamAdminFormOptions) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const updateTeam = async (input: { teamId: number; data: TAdminTeamData; notifyTeam?: boolean }) =>
    await unwrapMutation(
      fate.mutations.adminTeam.update({
        input,
        view: AdminTeamUpdateView,
      }),
    );

  const form = useForm<TUpdateGenericTeamDataFormSchema>({
    resolver: zodResolver(ZUpdateGenericTeamDataFormSchema),
    defaultValues: {
      name: team.name,
      url: team.url,
    },
  });

  const onSubmit = async (data: TUpdateGenericTeamDataFormSchema) => {
    try {
      await updateTeam({
        teamId: team.id,
        data,
      });

      toast({
        title: 'Success',
        description: 'Team has been updated successfully',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      toast({
        title: 'An error occurred',
        description: `We couldn't update the team. Please try again.`,
        variant: 'destructive',
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={classes.form}>
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Team Name</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="url"
          render={({ field }) => (
            <FormItem>
              <FormLabel required>Team URL</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              {!form.formState.errors.url && (
                <Text span size="xs" fw={400} className={classes.urlHint}>
                  {field.value ? `${getAppUrl()}/t/${field.value}` : <>A unique URL to identify the team</>}
                </Text>
              )}

              <FormMessage />
            </FormItem>
          )}
        />

        <Group justify="flex-end">
          <Button type="submit" loading={form.formState.isSubmitting}>
            Update
          </Button>
        </Group>
      </form>
    </Form>
  );
};

const ZUpdateTeamBillingFormSchema = ZAdminTeamDataSchema.pick({
  claims: true,
  originalSubscriptionClaimId: true,
}).extend({
  notifyTeam: z.boolean(),
});

type TUpdateTeamBillingFormSchema = z.infer<typeof ZUpdateTeamBillingFormSchema>;

const TeamAdminForm = ({ team }: TeamAdminFormOptions) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const updateTeam = async (input: { teamId: number; data: TAdminTeamData; notifyTeam?: boolean }) =>
    await unwrapMutation(
      fate.mutations.adminTeam.update({
        input,
        view: AdminTeamUpdateView,
      }),
    );

  const form = useForm<TUpdateTeamBillingFormSchema>({
    resolver: zodResolver(ZUpdateTeamBillingFormSchema),
    defaultValues: {
      claims: {
        memberCount: team.teamClaim.memberCount,
        envelopeItemCount: team.teamClaim.envelopeItemCount,
        recipientCount: team.teamClaim.recipientCount,
        envelopeContentCount: team.teamClaim.envelopeContentCount,
        envelopeContentImageCount: team.teamClaim.envelopeContentImageCount,
        flags: team.teamClaim.flags,
        documentRateLimits: team.teamClaim.documentRateLimits,
        documentQuota: team.teamClaim.documentQuota,
        emailRateLimits: team.teamClaim.emailRateLimits,
        emailQuota: team.teamClaim.emailQuota,
        apiRateLimits: team.teamClaim.apiRateLimits,
        apiQuota: team.teamClaim.apiQuota,
      },
      originalSubscriptionClaimId: team.teamClaim.originalSubscriptionClaimId || '',
      notifyTeam: true,
    },
  });

  const onSubmit = async ({ notifyTeam, ...values }: TUpdateTeamBillingFormSchema) => {
    try {
      const { isNotificationSent } = await updateTeam({
        teamId: team.id,
        data: values,
        notifyTeam,
      });

      form.setValue('notifyTeam', false);

      const description = match({ notifyTeam, isNotificationSent })
        .with({ isNotificationSent: true }, () => 'Team has been updated and its owner has been notified')
        .with({ notifyTeam: true }, () => 'Team has been updated. No limits changed, so no notification was sent')
        .otherwise(() => 'Team has been updated successfully');

      toast({
        title: 'Success',
        description,
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      toast({
        title: 'An error occurred',
        description: `We couldn't update the team. Please try again.`,
        variant: 'destructive',
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className={classes.form}>
        <FormField
          control={form.control}
          name="originalSubscriptionClaimId"
          render={({ field }) => (
            <FormItem>
              <FormLabel className={classes.labelWithIcon}>
                Inherited subscription claim
                <Tooltip>
                  <TooltipTrigger type="button">
                    <InfoIcon className={classes.labelIcon} />
                  </TooltipTrigger>

                  <TooltipContent className={classes.claimTooltip}>
                    <h2>
                      <strong>Inherited subscription claim</strong>
                    </h2>

                    <p>
                      This is the claim that this team was initially created with. Any feature flag changes to this
                      claim will be backported into this team.
                    </p>

                    <p>
                      For example, if the claim has a new flag "FLAG_1" set to true, then this team will get that flag
                      added.
                    </p>
                    <p>
                      This will ONLY backport feature flags which are set to true, anything disabled in the initial
                      claim will not be backported
                    </p>
                  </TooltipContent>
                </Tooltip>
              </FormLabel>
              <div className={classes.claimValue}>
                {field.value ? (
                  <Text span inherit ff="monospace">
                    {field.value}
                  </Text>
                ) : (
                  <Text span inherit c="dimmed">
                    No inherited claim
                  </Text>
                )}
              </div>
            </FormItem>
          )}
        />

        <div className={classes.formGrid}>
          <FormField
            control={form.control}
            name="claims.memberCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Member Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>Number of members allowed. 0 = Unlimited</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="claims.envelopeItemCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Envelope Item Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>Maximum number of uploaded files per envelope allowed</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="claims.recipientCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Recipient Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>Maximum number of recipients per document allowed. 0 = Unlimited</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="claims.envelopeContentCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Envelope Content Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>Maximum number of contents per envelope allowed. 0 = Unlimited</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="claims.envelopeContentImageCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Envelope Content Image Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>Maximum number of image contents per envelope allowed. 0 = Unlimited</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <div>
          <Text component="h3" fw={600}>
            Feature Flags
          </Text>
          <Text mt={4} c="dimmed" size="sm">
            Capabilities enabled for this team.
          </Text>

          <Box mt="sm" className={classes.flagsPanel}>
            {Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).map(({ key, label }) => {
              return (
                <FormField
                  key={key}
                  control={form.control}
                  name={`claims.flags.${key}`}
                  render={({ field }) => (
                    <FormItem className={classes.flagItem}>
                      <FormControl>
                        <Group gap="xs" wrap="nowrap">
                          <Checkbox id={`flag-${key}`} checked={field.value} onCheckedChange={field.onChange} />

                          <Text component="label" c="dimmed" size="sm" htmlFor={`flag-${key}`}>
                            {label}
                          </Text>
                        </Group>
                      </FormControl>
                    </FormItem>
                  )}
                />
              );
            })}
          </Box>
        </div>

        <ClaimLimitFields control={form.control} prefix="claims." />

        <FormField
          control={form.control}
          name="notifyTeam"
          render={({ field }) => (
            <FormItem>
              <Group gap="xs" wrap="nowrap">
                <FormControl>
                  <Checkbox id="notify-team" checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>

                <Text component="label" c="dimmed" size="sm" htmlFor="notify-team">
                  Notify the team about limit changes
                </Text>
              </Group>
              <FormDescription>
                Emails the team owner to let them know their limits have been updated. No email is sent if no limits
                changed.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <Group justify="flex-end">
          <Button type="submit" loading={form.formState.isSubmitting}>
            Update
          </Button>
        </Group>
      </form>
    </Form>
  );
};
