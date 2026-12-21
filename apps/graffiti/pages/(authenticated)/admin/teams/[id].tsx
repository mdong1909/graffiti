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
import { Alert, AlertDescription, AlertTitle } from '@graffiti/ui/primitives/alert';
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
          <div className="space-y-1">
            <Link className="font-medium hover:underline" href={`/admin/users/${row.original.userId}`}>
              {row.original.userName ?? row.original.userEmail}
            </Link>
            {row.original.userName && (
              <div className="font-mono text-muted-foreground text-xs">{row.original.userEmail}</div>
            )}
          </div>
        ),
      },
      {
        header: 'User ID',
        accessorKey: 'userId',
        cell: ({ row }) => <span className="font-mono text-muted-foreground text-xs">{row.original.userId}</span>,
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
          <span className="whitespace-nowrap font-mono text-muted-foreground text-xs">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
      {
        header: 'Actions',
        cell: ({ row }) => {
          const isOwner = row.original.userId === team.ownerUserId;

          const memberName = row.original.userName ?? row.original.userEmail;

          return (
            <div className="flex justify-end space-x-2">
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
            </div>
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

      <div className="mt-8 rounded-lg border p-4">
        <div>
          <p className="font-medium text-sm">Team details</p>
          <p className="mt-1 text-muted-foreground text-sm">Key identifiers for this team.</p>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <DetailsCard
            label="Team ID"
            action={
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 w-8 shrink-0 p-0"
                onClick={() => void onCopyToClipboard(String(team.id))}
                title="Copy team ID"
              >
                <CopyIcon className="h-4 w-4" />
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
        </div>
      </div>

      <div className="mt-8">
        <GenericTeamAdminForm team={team} />
      </div>

      {IS_GRAFFITI_CLOUD() && <AdminTagsSection subject={{ type: 'team', teamId: team.id }} className="my-10" />}

      <SettingsHeader hideDivider title="Team usage" subtitle="Current usage against team limits." className="mt-6" />

      <TeamUsagePanel
        teamId={team.id}
        monthlyStats={team.monthlyStats}
        teamClaim={team.teamClaim}
        capacityUsage={{
          members: members.length,
        }}
      />

      <div className="mt-6 rounded-lg border p-4">
        <Accordion type="single" collapsible>
          <AccordionItem value="global-settings" className="border-b-0">
            <AccordionTrigger className="py-0">
              <div className="text-left">
                <p className="font-semibold text-base">Global Settings</p>
                <p className="mt-1 text-muted-foreground text-sm">Default settings applied to this team.</p>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="mt-4">
                <AdminGlobalSettingsSection settings={team.teamGlobalSettings} />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>

      <SettingsHeader
        hideDivider
        title="Manage claims"
        subtitle={`Manage the ${team.name} team limits and features`}
        className="mt-16"
      />

      <TeamAdminForm team={team} />

      <div className="mt-16 space-y-10">
        <div>
          <h3 className="font-semibold text-base">Team Members</h3>
          <p className="mt-1 text-muted-foreground text-sm">People with access to this team.</p>

          <div className="mt-3">
            <DataTable columns={membersColumns} data={[...members]} />
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-base">Pending Invites</h3>
          <p className="mt-1 text-muted-foreground text-sm">Invites to this team that have not been answered yet.</p>

          <div className="mt-3">
            <DataTable columns={pendingInvitesColumns} data={[...pendingInvites]} />
          </div>
        </div>
      </div>

      <SettingsHeader hideDivider title="Danger Zone" subtitle="Irreversible actions for this team" className="mt-16" />

      <Alert className="my-6 flex flex-col justify-between p-6 sm:flex-row sm:items-center" variant="destructive">
        <div className="mb-4 sm:mb-0">
          <AlertTitle>Delete team</AlertTitle>

          <AlertDescription className="mr-2">
            Permanently delete this team. Documents will be orphaned (not deleted) so they remain accessible via the
            deleted-account service account.
          </AlertDescription>
        </div>

        <div>
          <AdminTeamDeleteDialog teamId={team.id} teamName={team.name} />
        </div>
      </Alert>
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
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
                <span className="font-normal text-foreground/50 text-xs">
                  {field.value ? `${getAppUrl()}/t/${field.value}` : <>A unique URL to identify the team</>}
                </span>
              )}

              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end">
          <Button type="submit" loading={form.formState.isSubmitting}>
            Update
          </Button>
        </div>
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
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <FormField
          control={form.control}
          name="originalSubscriptionClaimId"
          render={({ field }) => (
            <FormItem>
              <FormLabel className="flex items-center">
                Inherited subscription claim
                <Tooltip>
                  <TooltipTrigger type="button">
                    <InfoIcon className="mx-2 h-4 w-4" />
                  </TooltipTrigger>

                  <TooltipContent className="max-w-md space-y-2 p-4 text-foreground">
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
              <div className="rounded-lg border bg-muted/40 px-3 py-2.5 text-sm">
                {field.value ? (
                  <span className="font-mono text-foreground">{field.value}</span>
                ) : (
                  <span className="text-muted-foreground">No inherited claim</span>
                )}
              </div>
            </FormItem>
          )}
        />

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
          <h3 className="font-semibold text-base">Feature Flags</h3>
          <p className="mt-1 text-muted-foreground text-sm">Capabilities enabled for this team.</p>

          <div className="mt-3 space-y-2 rounded-md border p-4">
            {Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).map(({ key, label }) => {
              return (
                <FormField
                  key={key}
                  control={form.control}
                  name={`claims.flags.${key}`}
                  render={({ field }) => (
                    <FormItem className="flex items-center space-x-2">
                      <FormControl>
                        <div className="flex items-center">
                          <Checkbox id={`flag-${key}`} checked={field.value} onCheckedChange={field.onChange} />

                          <label
                            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
                            htmlFor={`flag-${key}`}
                          >
                            {label}
                          </label>
                        </div>
                      </FormControl>
                    </FormItem>
                  )}
                />
              );
            })}
          </div>
        </div>

        <ClaimLimitFields control={form.control} prefix="claims." />

        <FormField
          control={form.control}
          name="notifyTeam"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center">
                <FormControl>
                  <Checkbox id="notify-team" checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>

                <label className="ml-2 text-muted-foreground text-sm" htmlFor="notify-team">
                  Notify the team about limit changes
                </label>
              </div>
              <FormDescription>
                Emails the team owner to let them know their limits have been updated. No email is sent if no limits
                changed.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="flex justify-end">
          <Button type="submit" loading={form.formState.isSubmitting}>
            Update
          </Button>
        </div>
      </form>
    </Form>
  );
};
