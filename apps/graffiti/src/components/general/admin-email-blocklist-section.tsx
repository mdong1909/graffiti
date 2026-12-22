import { SITE_SETTINGS_EMAIL_BLOCKLIST_ID } from '@graffiti/lib/server-only/site-settings/schemas/email-blocklist';
import type { TSiteSettingsEmailBlocklistSchema } from '@graffiti/lib/server-only/site-settings/schemas/email-blocklist';
import { Button } from '@graffiti/ui/primitives/button';
import { FormRow } from '@graffiti/ui/primitives/form-row';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { Section } from '@graffiti/ui/primitives/section';
import { Switch } from '@graffiti/ui/primitives/switch';
import { Textarea } from '@graffiti/ui/primitives/textarea';
import { useToast } from '@graffiti/ui/primitives/use-toast';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from '@void/react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { useUpdateSiteSetting } from '~/client/admin/use-update-site-setting';

import classes from './admin-section.module.css';

const ZEmailBlocklistFormSchema = z.object({
  enabled: z.boolean(),
  domains: z.string(),
});

type TEmailBlocklistFormSchema = z.infer<typeof ZEmailBlocklistFormSchema>;

/**
 * Splits a comma-separated string into a normalised list of domains.
 * Normalisation (trim, lowercase, strip leading "@", dedupe) is applied
 * server-side by the schema as well — this is for display consistency.
 */
const parseDomainsInput = (value: string): Array<string> => {
  return Array.from(
    new Set(
      value
        .split(',')
        .map((entry) => entry.trim().toLowerCase().replace(/^@/, ''))
        .filter((entry) => entry.length > 0),
    ),
  );
};

type AdminEmailBlocklistSectionProps = {
  emailBlocklist: TSiteSettingsEmailBlocklistSchema | undefined;
};

export const AdminEmailBlocklistSection = ({ emailBlocklist }: AdminEmailBlocklistSectionProps) => {
  const { toast } = useToast();
  const router = useRouter();

  const form = useForm<TEmailBlocklistFormSchema>({
    resolver: zodResolver(ZEmailBlocklistFormSchema),
    defaultValues: {
      enabled: emailBlocklist?.enabled ?? false,
      domains: (emailBlocklist?.data?.domains ?? []).join(', '),
    },
  });

  const enabled = form.watch('enabled');

  const { updateSiteSetting, isPending: isUpdateSiteSettingLoading } = useUpdateSiteSetting();

  const onBlocklistUpdate = async ({ enabled, domains }: TEmailBlocklistFormSchema) => {
    try {
      const parsedDomains = parseDomainsInput(domains);

      await updateSiteSetting({
        id: SITE_SETTINGS_EMAIL_BLOCKLIST_ID,
        enabled,
        data: {
          domains: parsedDomains,
        },
      });

      // Reflect the normalised value back in the form.
      form.reset({
        enabled,
        domains: parsedDomains.join(', '),
      });

      toast({
        title: 'Email Blocklist Updated',
        description: 'The email blocklist has been updated successfully.',
        duration: 5000,
      });

      await router.refresh();
    } catch {
      toast({
        title: 'An unknown error occurred',
        variant: 'destructive',
        description:
          'We encountered an unknown error while attempting to update the email blocklist. Please try again later.',
      });
    }
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onBlocklistUpdate)} className={classes.form}>
        <Section
          title="Email blocklist"
          description='Block signups from additional email domains on top of the bundled disposable email list. Subdomains are matched automatically (e.g. blocking "bad.com" also blocks "foo.bad.com").'
          card
        >
          <FormField
            control={form.control}
            name="enabled"
            render={({ field }) => (
              <FormRow label="Enabled" description="Refuse signups from the domains below.">
                {({ labelId, descriptionId }) => (
                  <Switch
                    aria-labelledby={labelId}
                    aria-describedby={descriptionId}
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              </FormRow>
            )}
          />
        </Section>

        <Section title="Blocked domains">
          <fieldset className={classes.fields} disabled={!enabled} aria-disabled={!enabled}>
            <FormField
              control={form.control}
              name="domains"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Blocked Domains</FormLabel>

                  <FormControl>
                    <Textarea className={classes.textarea} placeholder="bad.com, spam.net, throwaway.io" {...field} />
                  </FormControl>

                  <FormDescription>Comma-separated list of email domains to block from signing up.</FormDescription>

                  <FormMessage />
                </FormItem>
              )}
            />
          </fieldset>

          <Button type="submit" loading={isUpdateSiteSettingLoading} className={classes.submit}>
            Update Blocklist
          </Button>
        </Section>
      </form>
    </Form>
  );
};
