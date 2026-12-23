import { IS_AI_FEATURES_CONFIGURED } from "@graffiti/shared/constants/app.ts";
import {
  DATE_FORMATS,
  DEFAULT_DOCUMENT_DATE_FORMAT,
} from "@graffiti/shared/constants/date-formats.ts";
import {
  DOCUMENT_SIGNATURE_TYPES,
  DocumentSignatureType,
} from "@graffiti/shared/constants/document.ts";
import { TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import { ZDefaultRecipientsSchema } from "@graffiti/shared/types/default-recipients.ts";
import type { TDefaultRecipients } from "@graffiti/shared/types/default-recipients.ts";
import { ZDocumentMetaDateFormatSchema } from "@graffiti/shared/types/document-meta.ts";
import type { TDocumentMetaDateFormat } from "@graffiti/shared/types/document-meta.ts";
import { recipientAbbreviation } from "@graffiti/shared/utils/recipient-formatter.ts";
import {
  extractTeamSignatureSettings,
  generateDefaultTeamSettings,
} from "@graffiti/shared/utils/teams.ts";
import { FormRow } from "@graffiti/ui/FormRow";
import { Section } from "@graffiti/ui/Section";
import { Sections } from "@graffiti/ui/Sections";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, Input, MultiSelect, Paper, Select, Stack, Text } from "@mantine/core";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { useCurrentTeam } from "~/client/team/team-provider";
import { AvatarWithText } from "~/client/ui/avatar-with-text";

import { FormStickySaveBar } from "../ui/form-sticky-save-bar";
import { DefaultRecipientsMultiSelectCombobox } from "./default-recipients-multiselect-combobox";
import { DocumentPreferencesResetDialog } from "./document-preferences-reset-dialog";
import { DocumentSignatureSettingsTooltip } from "./document-signature-settings-tooltip";
import { RecipientRoleSelect } from "./recipient-role-select";

import classes from "../ui/form.module.css";
import preferencesClasses from "./preferences-form.module.css";

/**
 * Can't infer this from the schema since we need to keep the schema inside the component to allow
 * it to be dynamic.
 */
export type TDocumentPreferencesFormSchema = {
  documentTimezone: string | null;
  documentDateFormat: TDocumentMetaDateFormat;
  signatureTypes: Array<DocumentSignatureType>;
  defaultRecipients: TDefaultRecipients;
  delegateDocumentOwnership: boolean;
  allowDocumentRejection: boolean;
  aiFeaturesEnabled: boolean;
};

type SettingsSubset = Pick<
  TeamGlobalSettings,
  | "documentTimezone"
  | "documentDateFormat"
  | "typedSignatureEnabled"
  | "uploadSignatureEnabled"
  | "drawSignatureEnabled"
  | "defaultRecipients"
  | "delegateDocumentOwnership"
  | "allowDocumentRejection"
  | "aiFeaturesEnabled"
>;

export type DocumentPreferencesFormProps = {
  settings: SettingsSubset;
  onFormSubmit: (data: TDocumentPreferencesFormSchema) => Promise<void>;
};

const getDocumentPreferencesFormValues = (
  settings: SettingsSubset,
): TDocumentPreferencesFormSchema => {
  const parsedDocumentDateFormat = ZDocumentMetaDateFormatSchema.safeParse(
    settings.documentDateFormat,
  );

  return {
    documentTimezone: settings.documentTimezone,
    documentDateFormat: parsedDocumentDateFormat.success
      ? parsedDocumentDateFormat.data
      : DEFAULT_DOCUMENT_DATE_FORMAT,
    signatureTypes: extractTeamSignatureSettings({ ...settings }),
    defaultRecipients: settings.defaultRecipients
      ? ZDefaultRecipientsSchema.parse(settings.defaultRecipients)
      : [],
    delegateDocumentOwnership: settings.delegateDocumentOwnership,
    allowDocumentRejection: settings.allowDocumentRejection,
    aiFeaturesEnabled: settings.aiFeaturesEnabled,
  };
};

export const DocumentPreferencesForm = ({
  settings,
  onFormSubmit,
}: DocumentPreferencesFormProps) => {
  const team = useCurrentTeam();

  const isAiFeaturesConfigured = IS_AI_FEATURES_CONFIGURED();

  const ZDocumentPreferencesFormSchema = z.object({
    documentTimezone: z.string().nullable(),
    documentDateFormat: ZDocumentMetaDateFormatSchema,
    signatureTypes: z.array(z.nativeEnum(DocumentSignatureType)).min(1, {
      message: "At least one signature type must be enabled",
    }),
    defaultRecipients: ZDefaultRecipientsSchema,
    delegateDocumentOwnership: z.boolean(),
    allowDocumentRejection: z.boolean(),
    aiFeaturesEnabled: z.boolean(),
  });

  const defaultValues = getDocumentPreferencesFormValues(settings);
  const baseResetValues = getDocumentPreferencesFormValues(generateDefaultTeamSettings());
  const resetValues = {
    ...baseResetValues,
    aiFeaturesEnabled: isAiFeaturesConfigured
      ? baseResetValues.aiFeaturesEnabled
      : defaultValues.aiFeaturesEnabled,
  };

  const form = useForm<TDocumentPreferencesFormSchema>({
    defaultValues,
    resolver: zodResolver(ZDocumentPreferencesFormSchema),
  });

  // Parse both sides through the schema so we compare canonical representations
  const parsedCurrentValues = ZDocumentPreferencesFormSchema.safeParse(defaultValues);
  const parsedResetValues = ZDocumentPreferencesFormSchema.safeParse(resetValues);

  const isResetToDefaultsVisible =
    !parsedCurrentValues.success ||
    !parsedResetValues.success ||
    JSON.stringify(parsedCurrentValues.data) !== JSON.stringify(parsedResetValues.data);

  const handleResetToDefaults = async () => {
    await onFormSubmit(resetValues);
    form.reset(resetValues);
  };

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
          <Section title="Documents" card>
            <Controller
              control={form.control}
              name="documentDateFormat"
              render={({ field, fieldState }) => (
                <FormRow label="Default Date Format" error={fieldState.error?.message}>
                  {({ labelId, descriptionId }) => (
                    <Select
                      allowDeselect={false}
                      data={DATE_FORMATS.map((format) => ({
                        value: format.value,
                        label: format.label,
                      }))}
                      aria-describedby={descriptionId}
                      value={field.value}
                      onChange={field.onChange}
                      aria-labelledby={labelId}
                      className={preferencesClasses.select}
                      data-testid="document-date-format-trigger"
                    />
                  )}
                </FormRow>
              )}
            />

            <Controller
              control={form.control}
              name="documentTimezone"
              render={({ field, fieldState }) => (
                <FormRow label="Default Time Zone" error={fieldState.error?.message}>
                  {({ labelId }) => (
                    <Select
                      data={TIME_ZONES}
                      searchable
                      clearable
                      nothingFoundMessage="No time zones found"
                      placeholder="Local timezone"
                      value={field.value}
                      onChange={field.onChange}
                      aria-labelledby={labelId}
                      className={preferencesClasses.select}
                      data-testid="document-timezone-trigger"
                    />
                  )}
                </FormRow>
              )}
            />

            <Controller
              control={form.control}
              name="delegateDocumentOwnership"
              render={({ field, fieldState }) => (
                <FormRow
                  label="Delegate Document Ownership"
                  description="Enable team API tokens to delegate document ownership to another team member."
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
                    />
                  )}
                </FormRow>
              )}
            />
          </Section>

          <Section title="Signing" card>
            <Controller
              control={form.control}
              name="signatureTypes"
              render={({ field, fieldState }) => (
                <FormRow
                  label="Default Signature Settings"
                  extra={<DocumentSignatureSettingsTooltip />}
                  description="Controls which signatures are allowed to be used when signing a document."
                  error={fieldState.error?.message}
                >
                  {({ labelId, descriptionId }) => (
                    <MultiSelect
                      data={Object.values(DOCUMENT_SIGNATURE_TYPES).map(({ label, value }) => ({
                        label,
                        value,
                      }))}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder={field.value.length > 0 ? undefined : "Select signature types"}
                      aria-labelledby={labelId}
                      aria-describedby={descriptionId}
                      className={preferencesClasses.picker}
                      data-testid="signature-types-trigger"
                    />
                  )}
                </FormRow>
              )}
            />

            <Controller
              control={form.control}
              name="allowDocumentRejection"
              render={({ field, fieldState }) => (
                <FormRow
                  label="Allow Document Rejection"
                  description="Controls whether recipients can reject documents from the signing page."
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
                      data-testid="allow-document-rejection-trigger"
                    />
                  )}
                </FormRow>
              )}
            />
          </Section>

          <Section title="Recipients">
            <Controller
              control={form.control}
              name="defaultRecipients"
              render={({ field }) => {
                const recipients = field.value;

                return (
                  <Input.Wrapper
                    label="Default Recipients"
                    labelElement="div"
                    description="Recipients that will be automatically added to new documents."
                  >
                    <Stack gap="md" mt={6}>
                      <DefaultRecipientsMultiSelectCombobox
                        listValues={recipients}
                        onChange={field.onChange}
                        teamId={team.id}
                      />

                      {recipients.map((recipient, index) => {
                        return (
                          <Paper
                            key={recipient.email}
                            withBorder
                            radius="lg"
                            p="sm"
                            className={classes.recipientRow}
                          >
                            <AvatarWithText
                              avatarFallback={recipientAbbreviation(recipient)}
                              primaryText={
                                <Text span size="sm" fw={500}>
                                  {recipient.name || recipient.email}
                                </Text>
                              }
                              secondaryText={
                                recipient.name ? (
                                  <Text span size="xs" c="dimmed">
                                    {recipient.email}
                                  </Text>
                                ) : undefined
                              }
                              className={classes.grow}
                            />
                            <Group gap="xs">
                              <RecipientRoleSelect
                                value={recipient.role}
                                onValueChange={(role: RecipientRole) => {
                                  field.onChange(
                                    recipients.map((recipient, idx) =>
                                      idx === index ? { ...recipient, role } : recipient,
                                    ),
                                  );
                                }}
                              />
                            </Group>
                          </Paper>
                        );
                      })}
                    </Stack>
                  </Input.Wrapper>
                );
              }}
            />
          </Section>

          {isAiFeaturesConfigured && (
            <Section title="AI" card>
              <Controller
                control={form.control}
                name="aiFeaturesEnabled"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="AI Features"
                    description="Enable AI-powered features such as automatic recipient detection. When enabled, document content will be sent to AI providers. We only use providers that do not retain data for training and prefer European regions where available."
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <Select
                        allowDeselect={false}
                        data={[
                          { value: "true", label: "Enabled" },
                          { value: "false", label: "Disabled" },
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
                      />
                    )}
                  </FormRow>
                )}
              />
            </Section>
          )}
        </Sections>

        <FormStickySaveBar
          isDirty={form.formState.isDirty}
          isSubmitting={form.formState.isSubmitting}
          onReset={() => form.reset()}
          resetToDefaults={
            isResetToDefaultsVisible ? (
              <DocumentPreferencesResetDialog
                isSubmitting={form.formState.isSubmitting}
                onReset={handleResetToDefaults}
                showAiFeatures={isAiFeaturesConfigured}
              />
            ) : undefined
          }
        />
      </Fieldset>
    </form>
  );
};
