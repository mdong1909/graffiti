import { OrganisationMemberRole } from '@graffiti/db/enums';
import { IS_GRAFFITI_CLOUD, getAppUrl } from '@graffiti/lib/constants/app';
import { AppError } from '@graffiti/lib/errors/app-error';
import { ZAdminOrganisationDataSchema } from '@graffiti/lib/types/admin/organisation';
import { SUBSCRIPTION_CLAIM_FEATURE_FLAGS } from '@graffiti/lib/types/subscription';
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
import { InfoIcon } from 'lucide-react';
import { useMemo } from 'react';
import { useFateClient, useListView, useView, useViews } from 'react-fate';
import { useForm } from 'react-hook-form';
import { match } from 'ts-pattern';
import { usePageRequest } from 'void-fate/react';
import type { FatePageMode } from 'void-fate/react';
import { z } from 'zod';

import {
  AdminOrganisationMemberListView,
  AdminOrganisationMemberView,
  AdminOrganisationTeamListView,
  AdminOrganisationTeamView,
  AdminOrganisationUpdateView,
  AdminOrganisationView,
  adminOrganisationRequest,
  parseAdminOrganisationJson,
} from '~/client/admin/organisations-views';
import type { TAdminOrganisationClaim } from '~/client/admin/organisations-views';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';

import { AdminOrganisationDeleteDialog } from '~/components/dialogs/admin-organisation-delete-dialog';
import { AdminOrganisationMemberDeleteDialog } from '~/components/dialogs/admin-organisation-member-delete-dialog';
import { AdminOrganisationMemberUpdateDialog } from '~/components/dialogs/admin-organisation-member-update-dialog';
import { AdminGlobalSettingsSection } from '~/components/general/admin-global-settings-section';
import { AdminTagsSection } from '~/components/general/admin-tags-section';
import { ClaimLimitFields } from '~/components/general/claim-limit-fields';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { OrganisationUsagePanel } from '~/components/general/organisation-usage-panel';
import { SettingsHeader } from '~/components/general/settings-header';

import { formatDate } from '@graffiti/lib/utils/format-date';
import { logger } from '@graffiti/lib/utils/logger';

import type { Props } from './[id].server';

export default function OrganisationGroupSettingsPage({ organisationId, ...page }: Props) {
  return (
    <AppFatePage {...page} record={organisationId}>
      {(mode) => <OrganisationContent organisationId={organisationId} mode={mode} />}
    </AppFatePage>
  );
}

const OrganisationContent = ({ organisationId, mode }: { organisationId: string; mode: FatePageMode }) => {
  const { adminOrganisation: organisationRef } = usePageRequest(adminOrganisationRequest(organisationId), { mode });
  const organisationView = useView(AdminOrganisationView, organisationRef);

  const [memberItems = []] = useListView(AdminOrganisationMemberListView, organisationView?.members);
  const members = useViews(
    AdminOrganisationMemberView,
    memberItems.map(({ node }) => node),
  );

  const [teamItems = []] = useListView(AdminOrganisationTeamListView, organisationView?.teams);
  const teams = useViews(
    AdminOrganisationTeamView,
    teamItems.map(({ node }) => node),
  );

  const organisation = useMemo(
    () =>
      organisationView && {
        id: organisationView.id,
        name: organisationView.name,
        url: organisationView.url,
        ownerUserId: organisationView.ownerUserId,
        ...parseAdminOrganisationJson(organisationView),
      },
    [organisationView],
  );

  const teamsColumns = useMemo(() => {
    return [
      {
        header: 'Team',
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link className="font-medium hover:underline" href={`/admin/teams/${row.original.id}`}>
            {row.original.name}
          </Link>
        ),
      },
      {
        header: 'Team ID',
        accessorKey: 'id',
        cell: ({ row }) => <span className="font-mono text-muted-foreground text-xs">{row.original.id}</span>,
      },
      {
        header: 'Team url',
        accessorKey: 'url',
        cell: ({ row }) => <span className="font-mono text-xs">{row.original.url}</span>,
      },
      {
        header: 'Created',
        accessorKey: 'createdAt',
        cell: ({ row }) => {
          return (
            <span className="whitespace-nowrap font-mono text-muted-foreground text-xs">
              {formatDate(row.original.createdAt)}
            </span>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof teams)[number]>>;
  }, []);

  const organisationMembersColumns = useMemo(() => {
    if (!organisation) {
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
          const isOwner = row.original.userId === organisation.ownerUserId;

          if (isOwner) {
            return <Badge>Owner</Badge>;
          }

          const roleLabel = match(row.original.organisationRole)
            .with(OrganisationMemberRole.ADMIN, () => 'Admin')
            .with(OrganisationMemberRole.MANAGER, () => 'Manager')
            .with(OrganisationMemberRole.MEMBER, () => 'Member')
            .exhaustive();

          return <Badge variant="secondary">{roleLabel}</Badge>;
        },
      },
      {
        header: 'Joined',
        accessorKey: 'createdAt',
        cell: ({ row }) => {
          return (
            <span className="whitespace-nowrap font-mono text-muted-foreground text-xs">
              {formatDate(row.original.createdAt)}
            </span>
          );
        },
      },
      {
        header: 'Actions',
        cell: ({ row }) => {
          const isOwner = row.original.userId === organisation.ownerUserId;

          const memberName = row.original.userName ?? row.original.userEmail;

          return (
            <div className="flex justify-end space-x-2">
              <AdminOrganisationMemberUpdateDialog
                trigger={<Button variant="outline">Update role</Button>}
                organisationId={organisationId}
                organisationMember={row.original}
                isOwner={isOwner}
              />

              {!isOwner && (
                <AdminOrganisationMemberDeleteDialog
                  organisationId={organisationId}
                  organisationName={organisation.name}
                  organisationMemberId={row.original.id}
                  organisationMemberName={memberName}
                  organisationMemberEmail={row.original.userEmail}
                />
              )}
            </div>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<(typeof members)[number]>>;
  }, [organisation]);

  if (!organisation) {
    return (
      <GenericErrorLayout
        errorCode={404}
        errorCodeMap={{
          404: {
            heading: 'Organisation not found',
            subHeading: '404 Organisation not found',
            message: 'The organisation you are looking for may have been removed, renamed or may have never existed.',
          },
        }}
        primaryButton={
          <Button asChild>
            <Link href={`/admin/organisations`}>Go back</Link>
          </Button>
        }
        secondaryButton={null}
      />
    );
  }

  return (
    <div>
      <SettingsHeader hideDivider title="Manage organisation" subtitle={`Manage the ${organisation.name} organisation`}>
        <Button variant="outline" asChild>
          <Link href={`/admin/organisation-insights/${organisationId}`}>View insights</Link>
        </Button>
      </SettingsHeader>

      <GenericOrganisationAdminForm organisation={organisation} />

      {IS_GRAFFITI_CLOUD() && (
        <AdminTagsSection subject={{ type: 'organisation', organisationId: organisation.id }} className="my-10" />
      )}

      <SettingsHeader
        hideDivider
        title="Organisation usage"
        subtitle="Current usage against organisation limits."
        className="mt-6"
      />

      <OrganisationUsagePanel
        organisationId={organisation.id}
        monthlyStats={organisation.monthlyStats}
        organisationClaim={organisation.organisationClaim}
        capacityUsage={{
          members: members.length,
          teams: teams.length,
        }}
      />

      <div className="mt-6 rounded-lg border p-4">
        <Accordion type="single" collapsible>
          <AccordionItem value="global-settings" className="border-b-0">
            <AccordionTrigger className="py-0">
              <div className="text-left">
                <p className="font-semibold text-base">Global Settings</p>
                <p className="mt-1 text-muted-foreground text-sm">Default settings applied to this organisation.</p>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <div className="mt-4">
                <AdminGlobalSettingsSection settings={organisation.organisationGlobalSettings} />
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </div>

      <SettingsHeader
        hideDivider
        title="Manage claims"
        subtitle={`Manage the ${organisation.name} organisation limits and features`}
        className="mt-16"
      />

      <OrganisationAdminForm organisation={organisation} />

      <div className="mt-16 space-y-10">
        <div>
          <h3 className="font-semibold text-base">Organisation Members</h3>
          <p className="mt-1 text-muted-foreground text-sm">People with access to this organisation.</p>

          <div className="mt-3">
            <DataTable columns={organisationMembersColumns} data={[...members]} />
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-base">Organisation Teams</h3>
          <p className="mt-1 text-muted-foreground text-sm">Teams that belong to this organisation.</p>

          <div className="mt-3">
            <DataTable columns={teamsColumns} data={[...teams]} />
          </div>
        </div>
      </div>

      <SettingsHeader
        hideDivider
        title="Danger Zone"
        subtitle="Irreversible actions for this organisation"
        className="mt-16"
      />

      <Alert className="my-6 flex flex-col justify-between p-6 sm:flex-row sm:items-center" variant="destructive">
        <div className="mb-4 sm:mb-0">
          <AlertTitle>Delete organisation</AlertTitle>

          <AlertDescription className="mr-2">
            Permanently delete this organisation. Documents will be orphaned (not deleted) so they remain accessible via
            the deleted-account service account.
          </AlertDescription>
        </div>

        <div>
          <AdminOrganisationDeleteDialog organisationId={organisation.id} organisationName={organisation.name} />
        </div>
      </Alert>
    </div>
  );
};

const ZUpdateGenericOrganisationDataFormSchema = ZAdminOrganisationDataSchema.pick({
  name: true,
  url: true,
});

type TUpdateGenericOrganisationDataFormSchema = z.infer<typeof ZUpdateGenericOrganisationDataFormSchema>;

type OrganisationAdminFormOptions = {
  organisation: {
    id: string;
    name: string;
    url: string;
    organisationClaim: TAdminOrganisationClaim;
  };
};

const GenericOrganisationAdminForm = ({ organisation }: OrganisationAdminFormOptions) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const updateOrganisation = async (input: {
    organisationId: string;
    data: z.infer<typeof ZAdminOrganisationDataSchema>;
    notifyOrganisation?: boolean;
  }) =>
    await unwrapMutation(
      fate.mutations.adminOrganisation.update({
        input,
        view: AdminOrganisationUpdateView,
      }),
    );

  const form = useForm<TUpdateGenericOrganisationDataFormSchema>({
    resolver: zodResolver(ZUpdateGenericOrganisationDataFormSchema),
    defaultValues: {
      name: organisation.name,
      url: organisation.url,
    },
  });

  const onSubmit = async (data: TUpdateGenericOrganisationDataFormSchema) => {
    try {
      await updateOrganisation({
        organisationId: organisation.id,
        data,
      });

      toast({
        title: 'Success',
        description: 'Organisation has been updated successfully',
        duration: 5000,
      });
    } catch (error_) {
      const error = AppError.parseError(error_);
      logger.error(error);

      toast({
        title: 'An error occurred',
        description: `We couldn't update the organisation. Please try again.`,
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
              <FormLabel required>Organisation Name</FormLabel>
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
              <FormLabel required>Organisation URL</FormLabel>
              <FormControl>
                <Input {...field} />
              </FormControl>
              {!form.formState.errors.url && (
                <span className="font-normal text-foreground/50 text-xs">
                  {field.value ? `${getAppUrl()}/o/${field.value}` : <>A unique URL to identify the organisation</>}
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

const ZUpdateOrganisationBillingFormSchema = ZAdminOrganisationDataSchema.pick({
  claims: true,
  originalSubscriptionClaimId: true,
}).extend({
  notifyOrganisation: z.boolean(),
});

type TUpdateOrganisationBillingFormSchema = z.infer<typeof ZUpdateOrganisationBillingFormSchema>;

const OrganisationAdminForm = ({ organisation }: OrganisationAdminFormOptions) => {
  const { toast } = useToast();
  const fate = useFateClient();

  const updateOrganisation = async (input: {
    organisationId: string;
    data: z.infer<typeof ZAdminOrganisationDataSchema>;
    notifyOrganisation?: boolean;
  }) =>
    await unwrapMutation(
      fate.mutations.adminOrganisation.update({
        input,
        view: AdminOrganisationUpdateView,
      }),
    );

  const form = useForm<TUpdateOrganisationBillingFormSchema>({
    resolver: zodResolver(ZUpdateOrganisationBillingFormSchema),
    defaultValues: {
      claims: {
        teamCount: organisation.organisationClaim.teamCount,
        memberCount: organisation.organisationClaim.memberCount,
        envelopeItemCount: organisation.organisationClaim.envelopeItemCount,
        recipientCount: organisation.organisationClaim.recipientCount,
        envelopeContentCount: organisation.organisationClaim.envelopeContentCount,
        envelopeContentImageCount: organisation.organisationClaim.envelopeContentImageCount,
        flags: organisation.organisationClaim.flags,
        documentRateLimits: organisation.organisationClaim.documentRateLimits,
        documentQuota: organisation.organisationClaim.documentQuota,
        emailRateLimits: organisation.organisationClaim.emailRateLimits,
        emailQuota: organisation.organisationClaim.emailQuota,
        apiRateLimits: organisation.organisationClaim.apiRateLimits,
        apiQuota: organisation.organisationClaim.apiQuota,
      },
      originalSubscriptionClaimId: organisation.organisationClaim.originalSubscriptionClaimId || '',
      notifyOrganisation: true,
    },
  });

  const onSubmit = async ({ notifyOrganisation, ...values }: TUpdateOrganisationBillingFormSchema) => {
    try {
      const { isNotificationSent } = await updateOrganisation({
        organisationId: organisation.id,
        data: values,
        notifyOrganisation,
      });

      form.setValue('notifyOrganisation', false);

      const description = match({ notifyOrganisation, isNotificationSent })
        .with({ isNotificationSent: true }, () => 'Organisation has been updated and its owner has been notified')
        .with(
          { notifyOrganisation: true },
          () => 'Organisation has been updated. No limits changed, so no notification was sent',
        )
        .otherwise(() => 'Organisation has been updated successfully');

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
        description: `We couldn't update the organisation. Please try again.`,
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
                      This is the claim that this organisation was initially created with. Any feature flag changes to
                      this claim will be backported into this organisation.
                    </p>

                    <p>
                      For example, if the claim has a new flag "FLAG_1" set to true, then this organisation will get
                      that flag added.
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
            name="claims.teamCount"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Team Count</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={0}
                    {...field}
                    onChange={(e) => field.onChange(Number.parseInt(e.target.value, 10) || 0)}
                  />
                </FormControl>
                <FormDescription>Number of teams allowed. 0 = Unlimited</FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />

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
          <p className="mt-1 text-muted-foreground text-sm">Capabilities enabled for this organisation.</p>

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
          name="notifyOrganisation"
          render={({ field }) => (
            <FormItem>
              <div className="flex items-center">
                <FormControl>
                  <Checkbox id="notify-organisation" checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>

                <label className="ml-2 text-muted-foreground text-sm" htmlFor="notify-organisation">
                  Notify the organisation about limit changes
                </label>
              </div>
              <FormDescription>
                Emails the organisation owner to let them know their limits have been updated. No email is sent if no
                limits changed.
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
