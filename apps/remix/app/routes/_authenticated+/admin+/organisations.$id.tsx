import { IS_DOCUMENSO_CLOUD, NEXT_PUBLIC_WEBAPP_URL } from '@documenso/lib/constants/app';
import { AppError } from '@documenso/lib/errors/app-error';
import { LicenseClient } from '@documenso/lib/server-only/license/license-client';
import type { TLicenseClaim } from '@documenso/lib/types/license';
import { SUBSCRIPTION_CLAIM_FEATURE_FLAGS } from '@documenso/lib/types/subscription';
import { getHighestOrganisationRoleInGroup } from '@documenso/lib/utils/organisations';
import { trpc } from '@documenso/trpc/react';
import type { TGetAdminOrganisationResponse } from '@documenso/trpc/server/admin-router/get-admin-organisation.types';
import { ZUpdateAdminOrganisationRequestSchema } from '@documenso/trpc/server/admin-router/update-admin-organisation.types';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@documenso/ui/primitives/accordion';
import { Alert, AlertDescription, AlertTitle } from '@documenso/ui/primitives/alert';
import { Badge } from '@documenso/ui/primitives/badge';
import { Button } from '@documenso/ui/primitives/button';
import { Checkbox } from '@documenso/ui/primitives/checkbox';
import { DataTable } from '@documenso/ui/primitives/data-table';
import type { DataTableColumnDef } from '@documenso/ui/primitives/data-table';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@documenso/ui/primitives/form/form';
import { Input } from '@documenso/ui/primitives/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@documenso/ui/primitives/select';
import { Tooltip, TooltipContent, TooltipTrigger } from '@documenso/ui/primitives/tooltip';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { OrganisationMemberRole } from '@prisma/client';
import { InfoIcon, Loader } from 'lucide-react';
import { useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router';
import { match } from 'ts-pattern';
import { z } from 'zod';

import { AdminOrganisationDeleteDialog } from '~/components/dialogs/admin-organisation-delete-dialog';
import { AdminOrganisationMemberDeleteDialog } from '~/components/dialogs/admin-organisation-member-delete-dialog';
import { AdminOrganisationMemberUpdateDialog } from '~/components/dialogs/admin-organisation-member-update-dialog';
import { AdminGlobalSettingsSection } from '~/components/general/admin-global-settings-section';
import { AdminTagsSection } from '~/components/general/admin-tags-section';
import { ClaimLimitFields } from '~/components/general/claim-limit-fields';
import { GenericErrorLayout } from '~/components/general/generic-error-layout';
import { OrganisationUsagePanel } from '~/components/general/organisation-usage-panel';
import { SettingsHeader } from '~/components/general/settings-header';

import { hasLicenseFlag } from '@documenso/lib/types/license';
import { formatDate } from '@documenso/lib/utils/format-date';
import { logger } from '@documenso/lib/utils/logger';
import type { Route } from './+types/organisations.$id';

export async function loader() {
  const licenseData = await LicenseClient.getInstance()?.getCachedLicense();

  return {
    licenseFlags: licenseData?.license?.flags,
  };
}

export default function OrganisationGroupSettingsPage({ params, loaderData }: Route.ComponentProps) {
  const { licenseFlags } = loaderData;

  const organisationId = params.id;

  const { data: organisation, isLoading: isLoadingOrganisation } = trpc.admin.organisation.get.useQuery(
    {
      organisationId,
    },
    {
      retry: false,
    },
  );

  const teamsColumns = useMemo(() => {
    return [
      {
        header: 'Team',
        accessorKey: 'name',
        cell: ({ row }) => (
          <Link className="font-medium hover:underline" to={`/admin/teams/${row.original.id}`}>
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
    ] satisfies Array<DataTableColumnDef<TGetAdminOrganisationResponse['teams'][number]>>;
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
            <Link className="font-medium hover:underline" to={`/admin/users/${row.original.user.id}`}>
              {row.original.user.name ?? row.original.user.email}
            </Link>
            {row.original.user.name && (
              <div className="font-mono text-muted-foreground text-xs">{row.original.user.email}</div>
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

          const highestRole = getHighestOrganisationRoleInGroup(
            row.original.organisationGroupMembers.map((ogm) => ogm.group),
          );

          const roleLabel = match(highestRole)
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

          const memberName = row.original.user.name ?? row.original.user.email;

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
                  organisationMemberEmail={row.original.user.email}
                />
              )}
            </div>
          );
        },
      },
    ] satisfies Array<DataTableColumnDef<TGetAdminOrganisationResponse['members'][number]>>;
  }, [organisation]);

  if (isLoadingOrganisation) {
    return (
      <div className="flex items-center justify-center rounded-lg py-32">
        <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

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
            <Link to={`/admin/organisations`}>Go back</Link>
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
          <Link to={`/admin/organisation-insights/${organisationId}`}>View insights</Link>
        </Button>
      </SettingsHeader>

      <GenericOrganisationAdminForm organisation={organisation} />

      {IS_DOCUMENSO_CLOUD() && (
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
          members: organisation.members.length,
          teams: organisation.teams.length,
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

      <OrganisationAdminForm organisation={organisation} licenseFlags={licenseFlags} />

      <div className="mt-16 space-y-10">
        <div>
          <h3 className="font-semibold text-base">Organisation Members</h3>
          <p className="mt-1 text-muted-foreground text-sm">People with access to this organisation.</p>

          <div className="mt-3">
            <DataTable columns={organisationMembersColumns} data={organisation.members} />
          </div>
        </div>

        <div>
          <h3 className="font-semibold text-base">Organisation Teams</h3>
          <p className="mt-1 text-muted-foreground text-sm">Teams that belong to this organisation.</p>

          <div className="mt-3">
            <DataTable columns={teamsColumns} data={organisation.teams} />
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
}

const ZUpdateGenericOrganisationDataFormSchema = ZUpdateAdminOrganisationRequestSchema.shape.data.pick({
  name: true,
  url: true,
});

type TUpdateGenericOrganisationDataFormSchema = z.infer<typeof ZUpdateGenericOrganisationDataFormSchema>;

type OrganisationAdminFormOptions = {
  organisation: TGetAdminOrganisationResponse;
  licenseFlags?: TLicenseClaim;
};

const GenericOrganisationAdminForm = ({ organisation }: OrganisationAdminFormOptions) => {
  const { toast } = useToast();
  const { mutateAsync: updateOrganisation } = trpc.admin.organisation.update.useMutation();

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
                  {field.value ? (
                    `${NEXT_PUBLIC_WEBAPP_URL()}/o/${field.value}`
                  ) : (
                    <>A unique URL to identify the organisation</>
                  )}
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

const ZUpdateOrganisationBillingFormSchema = ZUpdateAdminOrganisationRequestSchema.shape.data
  .pick({
    claims: true,
    originalSubscriptionClaimId: true,
  })
  .extend({
    notifyOrganisation: z.boolean(),
  });

type TUpdateOrganisationBillingFormSchema = z.infer<typeof ZUpdateOrganisationBillingFormSchema>;

const OrganisationAdminForm = ({ organisation, licenseFlags }: OrganisationAdminFormOptions) => {
  const { toast } = useToast();
  const { mutateAsync: updateOrganisation } = trpc.admin.organisation.update.useMutation();

  const { data: transportsData } = trpc.admin.emailTransport.find.useQuery({ perPage: 100 });
  const transports = transportsData?.data ?? [];
  const NONE_VALUE = '__none__';

  const hasRestrictedEnterpriseFeatures = Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).some(
    (flag) => flag.isEnterprise && !hasLicenseFlag(licenseFlags, flag.key),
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
        emailTransportId: organisation.organisationClaim.emailTransportId ?? null,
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
            {Object.values(SUBSCRIPTION_CLAIM_FEATURE_FLAGS).map(({ key, label, isEnterprise }) => {
              const isRestrictedFeature = isEnterprise && !hasLicenseFlag(licenseFlags, key);

              return (
                <FormField
                  key={key}
                  control={form.control}
                  name={`claims.flags.${key}`}
                  render={({ field }) => (
                    <FormItem className="flex items-center space-x-2">
                      <FormControl>
                        <div className="flex items-center">
                          <Checkbox
                            id={`flag-${key}`}
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            disabled={isRestrictedFeature && !field.value} // Allow disabling of restricted features.
                          />

                          <label
                            className="ml-2 flex flex-row items-center text-muted-foreground text-sm"
                            htmlFor={`flag-${key}`}
                          >
                            {label}
                            {isRestrictedFeature && ' ¹'}
                          </label>
                        </div>
                      </FormControl>
                    </FormItem>
                  )}
                />
              );
            })}
          </div>

          {hasRestrictedEnterpriseFeatures && (
            <Alert variant="neutral" className="mt-4">
              <AlertDescription>
                <span>¹&nbsp;</span>
                Your current license does not include these features.{' '}
                <Link
                  to="https://docs.documenso.com/users/licenses/enterprise-edition"
                  target="_blank"
                  className="text-foreground underline hover:opacity-80"
                >
                  Learn more
                </Link>
              </AlertDescription>
            </Alert>
          )}
        </div>

        <ClaimLimitFields control={form.control} prefix="claims." />

        <FormField
          control={form.control}
          name="claims.emailTransportId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email transport</FormLabel>
              <Select
                value={field.value ?? NONE_VALUE}
                onValueChange={(value) => field.onChange(value === NONE_VALUE ? null : value)}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder="Default (system mailer)" />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value={NONE_VALUE}>Default (system mailer)</SelectItem>
                  {transports.map((transport) => (
                    <SelectItem key={transport.id} value={transport.id}>
                      {transport.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FormDescription>Organisations without a transport use the system default mailer.</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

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
