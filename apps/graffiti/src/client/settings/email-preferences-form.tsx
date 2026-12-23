import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import {
  DEFAULT_DOCUMENT_EMAIL_SETTINGS,
  ZDocumentEmailSettingsSchema,
} from "@graffiti/shared/types/document-email.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { FormRow } from "@graffiti/ui/FormRow";
import { Notice } from "@graffiti/ui/Notice";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Input, Paper, Select, Stack, Text, TextInput } from "@mantine/core";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { useSession } from "~/client/auth/session";

import { FormStickySaveBar } from "../ui/form-sticky-save-bar";
import { DocumentEmailCheckboxes } from "./document-email-checkboxes";

import classes from "../ui/form.module.css";
import preferencesClasses from "./preferences-form.module.css";

const ZEmailPreferencesFormSchema = z.object({
  emailReplyTo: zEmail().nullable(),
  emailDocumentSettings: ZDocumentEmailSettingsSchema,
  includeSenderDetails: z.boolean(),
});

export type TEmailPreferencesFormSchema = z.infer<typeof ZEmailPreferencesFormSchema>;

type SettingsSubset = Pick<
  TeamGlobalSettings,
  "emailReplyTo" | "emailDocumentSettings" | "includeSenderDetails"
>;

export type EmailPreferencesFormProps = {
  settings: SettingsSubset;
  onFormSubmit: (data: TEmailPreferencesFormSchema) => Promise<void>;
};

export const EmailPreferencesForm = ({ settings, onFormSubmit }: EmailPreferencesFormProps) => {
  const { user } = useSession();

  const placeholderEmail = user.email ?? "user@example.com";

  const form = useForm<
    z.input<typeof ZEmailPreferencesFormSchema>,
    unknown,
    TEmailPreferencesFormSchema
  >({
    defaultValues: {
      emailReplyTo: settings.emailReplyTo,
      emailDocumentSettings: settings.emailDocumentSettings,
      includeSenderDetails: settings.includeSenderDetails,
    },
    resolver: zodResolver(ZEmailPreferencesFormSchema),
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
          <Section title="Replies">
            <Controller
              control={form.control}
              name="emailReplyTo"
              render={({ field, fieldState }) => (
                <TextInput
                  label="Reply to email"
                  description={
                    <>The email address which will show up in the "Reply To" field in emails</>
                  }
                  error={fieldState.error?.message}
                  {...field}
                  value={field.value ?? ""}
                  onChange={(value) => field.onChange(value.target.value || null)}
                  placeholder="noreply@example.com"
                  type="email"
                />
              )}
            />
          </Section>

          <Section title="Notifications">
            <Controller
              control={form.control}
              name="emailDocumentSettings"
              render={({ field }) => (
                <Input.Wrapper
                  label="Default Email Settings"
                  labelElement="div"
                  description="Controls the default email settings when new documents or templates are created. Updating these settings will not affect existing documents or templates."
                >
                  <Paper withBorder mt={6} radius="md" p="md" className={classes.stackSm}>
                    <DocumentEmailCheckboxes
                      value={{ ...DEFAULT_DOCUMENT_EMAIL_SETTINGS, ...field.value }}
                      onChange={(value) => field.onChange(value)}
                    />
                  </Paper>
                </Input.Wrapper>
              )}
            />
          </Section>

          <Section title="Invitations" card>
            <Controller
              control={form.control}
              name="includeSenderDetails"
              render={({ field, fieldState }) => (
                <>
                  <FormRow
                    label="Include Sender Details"
                    description="Choose Yes to show the individual sender's name alongside the team name in signing invitations. Choose No to show only the team name."
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <Select
                        allowDeselect={false}
                        data={[
                          { value: "true", label: "Yes" },
                          { value: "false", label: "No" },
                        ]}
                        {...field}
                        aria-describedby={descriptionId}
                        value={field.value.toString()}
                        onChange={(value) => {
                          if (value !== null) {
                            field.onChange(value === "true");
                          }
                        }}
                        aria-labelledby={labelId}
                        className={preferencesClasses.select}
                        data-testid="include-sender-details-trigger"
                      />
                    )}
                  </FormRow>

                  <Stack gap="xs" className={preferencesClasses.rowDetail}>
                    <Text size="xs" fw={500} c="dimmed">
                      Preview
                    </Text>

                    <Notice
                      tone="neutral"
                      icon={EnvelopeSimpleIcon}
                      className={classes.previewAlert}
                    >
                      <p>
                        {field.value ? (
                          <>
                            "{placeholderEmail}" on behalf of "Team Name" has invited you to sign
                            "example document".
                          </>
                        ) : (
                          <>"Team Name" has invited you to sign "example document".</>
                        )}
                      </p>
                    </Notice>

                    <Text size="xs" c="dimmed">
                      If a custom message has been provided while configuring the document, it
                      replaces the default body text, but the heading still follows this setting.
                    </Text>
                  </Stack>
                </>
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
