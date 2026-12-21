import { OrganisationMemberRole } from '@graffiti/db/enums';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { ORGANISATION_MEMBER_ROLE_HIERARCHY } from '@graffiti/lib/constants/organisations';
import { ORGANISATION_MEMBER_ROLE_MAP } from '@graffiti/lib/constants/organisations-translations';
import { ZUpdateOrganisationAuthenticationPortalRequestSchema } from '@graffiti/lib/types/organisation/update-organisation-authentication-portal';
import { domainRegex } from '@graffiti/lib/utils/domain-regex';
import {
  formatOrganisationCallbackUrl,
  formatOrganisationLoginUrl,
} from '@graffiti/lib/utils/organisation-authentication-portal';
import { CopyTextButton } from '@graffiti/ui/components/common/copy-text-button';
import { Alert, AlertDescription } from '@graffiti/ui/primitives/alert';
import { Button } from '@graffiti/ui/primitives/button';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@graffiti/ui/primitives/form/form';
import { Input } from '@graffiti/ui/primitives/input';
import { Label } from '@graffiti/ui/primitives/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { SpinnerBox } from '@graffiti/ui/primitives/spinner';
import { Switch } from '@graffiti/ui/primitives/switch';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useFateClient, useView } from 'react-fate';
import { useForm } from 'react-hook-form';
import { usePageRequest } from 'void-fate/react';
import { z } from 'zod';

import { logger } from '@graffiti/lib/utils/logger';
import { AppFatePage } from '~/client/fate/app-fate-page';
import { unwrapMutation } from '~/client/fate/unwrap-mutation';
import {
  OrganisationAuthenticationPortalView,
  organisationAuthenticationPortalRequest,
} from '~/client/organisation/views';
import { SettingsHeader } from '~/components/general/settings-header';

import type { Props } from './index.server';

const ZProviderFormSchema = ZUpdateOrganisationAuthenticationPortalRequestSchema.shape.data
  .pick({
    enabled: true,
    wellKnownUrl: true,
    clientId: true,
    autoProvisionUsers: true,
    defaultOrganisationRole: true,
    allowPersonalOrganisations: true,
  })
  .extend({
    clientSecret: z.string().nullable(),
    allowedDomains: z.string().refine(
      (value) => {
        const domains = value.split(' ').filter(Boolean);

        return domains.every((domain) => domainRegex.test(domain));
      },
      {
        message: 'Invalid domains',
      },
    ),
  });

type TProviderFormSchema = z.infer<typeof ZProviderFormSchema>;

export default function OrganisationSettingSSOLoginPage({ orgUrl, ...page }: Props) {
  return (
    <AppFatePage {...page} record={orgUrl}>
      {() => <OrganisationSettingSSOLoginPageContent orgUrl={orgUrl} />}
    </AppFatePage>
  );
}

function OrganisationSettingSSOLoginPageContent({ orgUrl }: { orgUrl: string }) {
  const { organisation: organisationRef } = usePageRequest(organisationAuthenticationPortalRequest(orgUrl));
  const authenticationPortal = useView(OrganisationAuthenticationPortalView, organisationRef)?.authenticationPortal;

  if (!authenticationPortal) {
    return <SpinnerBox className="py-32" />;
  }

  return (
    <div>
      <SettingsHeader
        hideDivider
        title="Organisation SSO Portal"
        subtitle="Manage a custom SSO login portal for your organisation."
      />

      <SSOProviderForm authenticationPortal={authenticationPortal} />
    </div>
  );
}

type SSOProviderFormProps = {
  authenticationPortal: {
    defaultOrganisationRole: OrganisationMemberRole;
    enabled: boolean;
    clientId: string;
    wellKnownUrl: string;
    autoProvisionUsers: boolean;
    allowedDomains: ReadonlyArray<string>;
    allowPersonalOrganisations: boolean;
    clientSecretProvided: boolean;
  };
};

const SSOProviderForm = ({ authenticationPortal }: SSOProviderFormProps) => {
  const { toast } = useToast();

  const organisation = useCurrentOrganisation();

  const fate = useFateClient();

  const updateOrganisationAuthenticationPortal = async (
    input: z.infer<typeof ZUpdateOrganisationAuthenticationPortalRequestSchema>,
  ) => {
    await unwrapMutation(
      fate.mutations.organisation.updateAuthenticationPortal({
        input,
        view: OrganisationAuthenticationPortalView,
      }),
    );
  };

  const form = useForm<TProviderFormSchema>({
    resolver: zodResolver(ZProviderFormSchema),
    defaultValues: {
      enabled: authenticationPortal.enabled,
      clientId: authenticationPortal.clientId,
      clientSecret: authenticationPortal.clientSecretProvided ? null : '',
      wellKnownUrl: authenticationPortal.wellKnownUrl,
      autoProvisionUsers: authenticationPortal.autoProvisionUsers,
      defaultOrganisationRole: authenticationPortal.defaultOrganisationRole,
      allowedDomains: authenticationPortal.allowedDomains.join(' '),
      allowPersonalOrganisations: authenticationPortal.allowPersonalOrganisations,
    },
  });

  const onSubmit = async (values: TProviderFormSchema) => {
    const { enabled, clientId, clientSecret, wellKnownUrl } = values;

    if (enabled && !clientId) {
      form.setError('clientId', {
        message: 'Client ID is required',
      });

      return;
    }

    if (enabled && clientSecret === '') {
      form.setError('clientSecret', {
        message: 'Client secret is required',
      });

      return;
    }

    if (enabled && !wellKnownUrl) {
      form.setError('wellKnownUrl', {
        message: 'Well-known URL is required',
      });

      return;
    }

    try {
      await updateOrganisationAuthenticationPortal({
        organisationId: organisation.id,
        data: {
          enabled,
          clientId,
          clientSecret: values.clientSecret ?? undefined,
          wellKnownUrl,
          autoProvisionUsers: values.autoProvisionUsers,
          defaultOrganisationRole: values.defaultOrganisationRole,
          allowedDomains: values.allowedDomains.split(' ').filter(Boolean),
          allowPersonalOrganisations: values.allowPersonalOrganisations,
        },
      });

      toast({
        title: 'Success',
        description: 'Provider has been updated successfully',
        duration: 5000,
      });
    } catch (error) {
      logger.error(error);

      toast({
        title: 'An error occurred',
        description: `We couldn't update the provider. Please try again.`,
        variant: 'destructive',
      });
    }
  };

  const isSsoEnabled = form.watch('enabled');

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <fieldset disabled={form.formState.isSubmitting} className="space-y-6">
          <div className="space-y-2">
            <Label>Organisation authentication portal URL</Label>

            <div className="relative">
              <Input className="pr-12" disabled value={formatOrganisationLoginUrl(organisation.url)} />
              <div className="absolute top-0 right-2 bottom-0 flex items-center justify-center">
                <CopyTextButton
                  value={formatOrganisationLoginUrl(organisation.url)}
                  onCopySuccess={() => toast({ title: 'Copied to clipboard' })}
                />
              </div>
            </div>

            <p className="text-muted-foreground text-xs">
              This is the URL which users will use to sign in to your organisation.
            </p>
          </div>

          <div className="space-y-2">
            <Label>Redirect URI</Label>

            <div className="relative">
              <Input className="pr-12" disabled value={formatOrganisationCallbackUrl(organisation.url)} />
              <div className="absolute top-0 right-2 bottom-0 flex items-center justify-center">
                <CopyTextButton
                  value={formatOrganisationCallbackUrl(organisation.url)}
                  onCopySuccess={() => toast({ title: 'Copied to clipboard' })}
                />
              </div>
            </div>

            <p className="text-muted-foreground text-xs">Add this URL to your provider's allowed redirect URIs</p>
          </div>

          <div className="space-y-2">
            <Label>Required scopes</Label>

            <Input className="pr-12" disabled value={`openid profile email`} />

            <p className="text-muted-foreground text-xs">
              This is the required scopes you must set in your provider's settings
            </p>
          </div>

          <FormField
            control={form.control}
            name="wellKnownUrl"
            render={({ field }) => (
              <FormItem>
                <FormLabel required={isSsoEnabled}>Issuer URL</FormLabel>
                <FormControl>
                  <Input placeholder="https://your-provider.com/.well-known/openid-configuration" {...field} />
                </FormControl>

                {!form.formState.errors.wellKnownUrl && (
                  <p className="text-muted-foreground text-xs">The OpenID discovery endpoint URL for your provider</p>
                )}
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="clientId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required={isSsoEnabled}>Client ID</FormLabel>
                  <FormControl>
                    <Input id="client-id" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="clientSecret"
              render={({ field }) => (
                <FormItem>
                  <FormLabel required={isSsoEnabled}>Client Secret</FormLabel>
                  <FormControl>
                    <Input
                      id="client-secret"
                      type="password"
                      {...field}
                      value={field.value ?? ''}
                      placeholder="**********************"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="defaultOrganisationRole"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Default Organisation Role for New Users</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select default role" />
                    </SelectTrigger>
                    <SelectContent>
                      {ORGANISATION_MEMBER_ROLE_HIERARCHY[OrganisationMemberRole.MANAGER].map((role) => (
                        <SelectItem key={role} value={role}>
                          {ORGANISATION_MEMBER_ROLE_MAP[role]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="allowedDomains"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Allowed Email Domains</FormLabel>
                <FormControl>
                  <Textarea {...field} placeholder="your-domain.com another-domain.com" className="min-h-[80px]" />
                </FormControl>

                {!form.formState.errors.allowedDomains && (
                  <p className="text-muted-foreground text-xs">
                    Space-separated list of domains. Leave empty to allow all domains.
                  </p>
                )}

                <FormMessage />
              </FormItem>
            )}
          />

          {/* Todo: This is just dummy toggle, we need to decide what this does first. */}
          {/* <FormField
            control={form.control}
            name="autoProvisionUsers"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border px-4 py-3">
                <div className="space-y-0.5">
                  <FormLabel>
                    Auto-provision Users
                  </FormLabel>
                  <p className="text-muted-foreground text-sm">
                    Automatically create accounts for new users on first login
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          /> */}

          <FormField
            control={form.control}
            name="allowPersonalOrganisations"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border px-4 py-3">
                <div className="space-y-0.5">
                  <FormLabel>Allow Personal Organisations</FormLabel>
                  <p className="text-muted-foreground text-sm">
                    When enabled, users signing in via SSO for the first time will also receive their own personal
                    organisation.
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="enabled"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border px-4 py-3">
                <div className="space-y-0.5">
                  <FormLabel>Enable SSO portal</FormLabel>
                  <p className="text-muted-foreground text-sm">
                    Whether to enable the SSO portal for your organisation
                  </p>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Alert variant="warning">
            <AlertDescription>
              Please note that anyone who signs in through your portal will be added to your organisation as a member.
            </AlertDescription>
          </Alert>

          <div className="flex justify-end gap-2">
            <Button loading={form.formState.isSubmitting} type="submit">
              Update
            </Button>
          </div>
        </fieldset>
      </form>
    </Form>
  );
};
