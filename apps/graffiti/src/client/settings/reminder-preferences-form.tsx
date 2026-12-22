import {
  DEFAULT_ENVELOPE_EXPIRATION_PERIOD,
  ZEnvelopeExpirationPeriod,
} from "@graffiti/shared/constants/envelope-expiration.ts";
import type { TEnvelopeExpirationPeriod } from "@graffiti/shared/constants/envelope-expiration.ts";
import {
  DEFAULT_ENVELOPE_REMINDER_SETTINGS,
  ZEnvelopeReminderSettings,
} from "@graffiti/shared/constants/envelope-reminder.ts";
import type { TEnvelopeReminderSettings } from "@graffiti/shared/constants/envelope-reminder.ts";
import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { ExpirationPeriodPicker } from "@graffiti/ui/components/document/expiration-period-picker";
import { ReminderSettingsPicker } from "@graffiti/ui/components/document/reminder-settings-picker";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset } from "@mantine/core";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { FormStickySaveBar } from "../ui/form-sticky-save-bar";

import classes from "../ui/form.module.css";

const ZReminderPreferencesFormSchema = z.object({
  envelopeExpirationPeriod: ZEnvelopeExpirationPeriod,
  reminderSettings: ZEnvelopeReminderSettings,
});

export type TReminderPreferencesFormSchema = {
  envelopeExpirationPeriod: TEnvelopeExpirationPeriod;
  reminderSettings: TEnvelopeReminderSettings;
};

type SettingsSubset = Pick<TeamGlobalSettings, "envelopeExpirationPeriod" | "reminderSettings">;

export type ReminderPreferencesFormProps = {
  settings: SettingsSubset;
  onFormSubmit: (data: TReminderPreferencesFormSchema) => Promise<void>;
};

export const ReminderPreferencesForm = ({
  settings,
  onFormSubmit,
}: ReminderPreferencesFormProps) => {
  const form = useForm<TReminderPreferencesFormSchema>({
    defaultValues: {
      envelopeExpirationPeriod:
        settings.envelopeExpirationPeriod ?? DEFAULT_ENVELOPE_EXPIRATION_PERIOD,
      reminderSettings: settings.reminderSettings ?? DEFAULT_ENVELOPE_REMINDER_SETTINGS,
    },
    resolver: zodResolver(ZReminderPreferencesFormSchema),
  });

  const handleFormSubmit = form.handleSubmit(async (data) => {
    try {
      await onFormSubmit(data);
    } catch {
      // The page handler shows its own error. Keep the form dirty so
      // the save bar stays visible and the user can retry.
      return;
    }

    form.reset(data);
  });

  return (
    <Form {...form}>
      <form onSubmit={handleFormSubmit}>
        <Fieldset
          variant="unstyled"
          className={classes.stackLg}
          disabled={form.formState.isSubmitting}
        >
          <Sections>
            <Section title="Expiration">
              <FormField
                control={form.control}
                name="envelopeExpirationPeriod"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default Envelope Expiration</FormLabel>
                    <FormControl>
                      <ExpirationPeriodPicker value={field.value} onChange={field.onChange} />
                    </FormControl>

                    <FormDescription>
                      Controls how long recipients have to complete signing before the document
                      expires. After expiration, recipients can no longer sign the document.
                    </FormDescription>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>

            <Section title="Signing reminders">
              <FormField
                control={form.control}
                name="reminderSettings"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Default Signing Reminders</FormLabel>
                    <FormControl>
                      <ReminderSettingsPicker value={field.value} onChange={field.onChange} />
                    </FormControl>

                    <FormDescription>
                      Controls when and how often reminder emails are sent to recipients who have
                      not yet completed signing.
                    </FormDescription>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </Section>
          </Sections>

          <FormStickySaveBar
            isDirty={form.formState.isDirty}
            isSubmitting={form.formState.isSubmitting}
            onReset={() => form.reset()}
          />
        </Fieldset>
      </form>
    </Form>
  );
};
