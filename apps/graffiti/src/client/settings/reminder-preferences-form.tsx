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
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { zodResolver } from "@hookform/resolvers/zod";
import { Box, Fieldset, Input } from "@mantine/core";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { FormStickySaveBar } from "../ui/form-sticky-save-bar";
import { ExpirationPeriodPicker } from "./expiration-period-picker";
import { ReminderSettingsPicker } from "./reminder-settings-picker";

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
    <form onSubmit={handleFormSubmit}>
      <Fieldset
        variant="unstyled"
        className={classes.stackLg}
        disabled={form.formState.isSubmitting}
      >
        <Sections>
          <Section title="Expiration">
            <Controller
              control={form.control}
              name="envelopeExpirationPeriod"
              render={({ field, fieldState }) => (
                <Input.Wrapper
                  label="Default Envelope Expiration"
                  labelElement="div"
                  description="Controls how long recipients have to complete signing before the document expires. After expiration, recipients can no longer sign the document."
                  error={fieldState.error?.message}
                >
                  <Box mt={6}>
                    <ExpirationPeriodPicker value={field.value} onChange={field.onChange} />
                  </Box>
                </Input.Wrapper>
              )}
            />
          </Section>

          <Section title="Signing reminders">
            <Controller
              control={form.control}
              name="reminderSettings"
              render={({ field, fieldState }) => (
                <Input.Wrapper
                  label="Default Signing Reminders"
                  labelElement="div"
                  description="Controls when and how often reminder emails are sent to recipients who have not yet completed signing."
                  error={fieldState.error?.message}
                >
                  <Box mt={6}>
                    <ReminderSettingsPicker value={field.value} onChange={field.onChange} />
                  </Box>
                </Input.Wrapper>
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
  );
};
