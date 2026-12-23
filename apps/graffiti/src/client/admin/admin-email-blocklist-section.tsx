import { useFlash } from "@graffiti/client/hooks/use-flash.ts";
import { SITE_SETTINGS_EMAIL_BLOCKLIST_ID } from "@graffiti/shared/site-settings/schemas/email-blocklist.ts";
import type { TSiteSettingsEmailBlocklistSchema } from "@graffiti/shared/site-settings/schemas/email-blocklist.ts";
import { ControlNote } from "@graffiti/ui/ControlNote";
import { FormRow } from "@graffiti/ui/FormRow";
import { Section } from "@graffiti/ui/Section";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button, Group, Switch, Textarea } from "@mantine/core";
import { CheckIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import { useUpdateSiteSetting } from "~/client/admin/use-update-site-setting";

import classes from "./admin-section.module.css";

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
        .split(",")
        .map((entry) => entry.trim().toLowerCase().replace(/^@/, ""))
        .filter((entry) => entry.length > 0),
    ),
  );
};

type AdminEmailBlocklistSectionProps = {
  emailBlocklist: TSiteSettingsEmailBlocklistSchema | undefined;
};

export const AdminEmailBlocklistSection = ({ emailBlocklist }: AdminEmailBlocklistSectionProps) => {
  const router = useRouter();
  const updated = useFlash();

  const [updateError, setUpdateError] = useState<string | null>(null);

  const form = useForm<TEmailBlocklistFormSchema>({
    resolver: zodResolver(ZEmailBlocklistFormSchema),
    defaultValues: {
      enabled: emailBlocklist?.enabled ?? false,
      domains: (emailBlocklist?.data?.domains ?? []).join(", "),
    },
  });

  const enabled = useWatch({
    control: form.control,
    name: "enabled",
  });

  const { updateSiteSetting, isPending: isUpdateSiteSettingLoading } = useUpdateSiteSetting();

  const onBlocklistUpdate = async ({ enabled, domains }: TEmailBlocklistFormSchema) => {
    setUpdateError(null);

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
        domains: parsedDomains.join(", "),
      });

      updated.flash();

      await router.refresh();
    } catch {
      setUpdateError(
        "We encountered an unknown error while attempting to update the email blocklist. Please try again later.",
      );
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onBlocklistUpdate)} className={classes.form}>
      <Section
        title="Email blocklist"
        description='Refuse new accounts from additional email domains on top of the bundled disposable email list. Subdomains are matched automatically (e.g. blocking "bad.com" also blocks "foo.bad.com").'
        card
      >
        <Controller
          control={form.control}
          name="enabled"
          render={({ field }) => (
            <FormRow
              label="Enabled"
              description="Refuse new accounts from the domains below, even with an invitation."
            >
              {({ labelId, descriptionId }) => (
                <Switch
                  aria-labelledby={labelId}
                  aria-describedby={descriptionId}
                  checked={field.value}
                  onChange={(event) => field.onChange(event.currentTarget.checked)}
                />
              )}
            </FormRow>
          )}
        />
      </Section>

      <Section title="Blocked domains">
        <fieldset className={classes.fields} disabled={!enabled} aria-disabled={!enabled}>
          <Controller
            control={form.control}
            name="domains"
            render={({ field, fieldState }) => (
              <Textarea
                label="Blocked Domains"
                description="Comma-separated list of email domains to block from signing up."
                error={fieldState.error?.message}
                classNames={{ input: classes.textarea }}
                placeholder="bad.com, spam.net, throwaway.io"
                {...field}
              />
            )}
          />
        </fieldset>

        <Group gap="sm" justify="flex-end" wrap="nowrap" className={classes.submit}>
          <ControlNote>{updateError}</ControlNote>

          <Button type="submit" loading={isUpdateSiteSettingLoading}>
            {updated.isOn ? (
              <Group component="span" gap={6} wrap="nowrap">
                <CheckIcon size={16} />
                Blocklist updated
              </Group>
            ) : (
              "Update Blocklist"
            )}
          </Button>
        </Group>
      </Section>
    </form>
  );
};
