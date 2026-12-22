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
import { DocumentVisibility } from "@graffiti/shared/records/enums.ts";
import type { RecipientRole } from "@graffiti/shared/records/enums.ts";
import type { TeamGlobalSettings } from "@graffiti/shared/records/rows.ts";
import type { TDefaultRecipients } from "@graffiti/shared/types/default-recipients.ts";
import { ZDefaultRecipientsSchema } from "@graffiti/shared/types/default-recipients.ts";
import { ZDocumentMetaDateFormatSchema } from "@graffiti/shared/types/document-meta.ts";
import type { TDocumentMetaDateFormat } from "@graffiti/shared/types/document-meta.ts";
import { recipientAbbreviation } from "@graffiti/shared/utils/recipient-formatter.ts";
import {
  extractTeamSignatureSettings,
  generateDefaultTeamSettings,
  isPersonalLayout,
} from "@graffiti/shared/utils/teams.ts";
import { DocumentSignatureSettingsTooltip } from "@graffiti/ui/components/document/document-signature-settings-tooltip";
import { RecipientRoleSelect } from "@graffiti/ui/components/recipient/recipient-role-select";
import { AvatarWithText } from "@graffiti/ui/primitives/avatar";
import { Combobox } from "@graffiti/ui/primitives/combobox";
import { FormRow } from "@graffiti/ui/primitives/form-row";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
} from "@graffiti/ui/primitives/form/form";
import { MultiSelectCombobox } from "@graffiti/ui/primitives/multi-select-combobox";
import { Section, Sections } from "@graffiti/ui/primitives/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { useSession } from "@graffiti/ui/providers/session";
import { zodResolver } from "@hookform/resolvers/zod";
import { Fieldset, Group, Paper, Stack, Text } from "@mantine/core";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { DocumentPreferencesResetDialog } from "~/components/dialogs/document-preferences-reset-dialog";
import { useCurrentTeam } from "~/providers/team";

import { DefaultRecipientsMultiSelectCombobox } from "../general/default-recipients-multiselect-combobox";
import { FormStickySaveBar } from "./form-sticky-save-bar";

import classes from "./form.module.css";
import preferencesClasses from "./preferences-form.module.css";

/**
 * Can't infer this from the schema since we need to keep the schema inside the component to allow
 * it to be dynamic.
 */
export type TDocumentPreferencesFormSchema = {
  documentVisibility: DocumentVisibility;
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
  | "documentVisibility"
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
    documentVisibility: settings.documentVisibility,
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
  const { teams } = useSession();
  const team = useCurrentTeam();

  const isAiFeaturesConfigured = IS_AI_FEATURES_CONFIGURED();

  const isPersonalLayoutMode = isPersonalLayout(teams);

  const ZDocumentPreferencesFormSchema = z.object({
    documentVisibility: z.nativeEnum(DocumentVisibility),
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
    <Form {...form}>
      <form onSubmit={handleFormSubmit}>
        <Fieldset
          variant="unstyled"
          className={classes.stackLg}
          disabled={form.formState.isSubmitting}
        >
          <Sections>
            <Section title="Documents" card>
              {!isPersonalLayoutMode && (
                <FormField
                  control={form.control}
                  name="documentVisibility"
                  render={({ field, fieldState }) => (
                    <FormRow
                      label="Default Document Visibility"
                      description="Controls the default visibility of an uploaded document."
                      error={fieldState.error?.message}
                    >
                      {({ labelId, descriptionId }) => (
                        <FormItem>
                          <FormControl>
                            <Select
                              {...field}
                              aria-describedby={descriptionId}
                              value={field.value}
                              onValueChange={field.onChange}
                            >
                              <SelectTrigger
                                aria-labelledby={labelId}
                                className={preferencesClasses.select}
                                data-testid="document-visibility-trigger"
                              >
                                <SelectValue />
                              </SelectTrigger>

                              <SelectContent>
                                <SelectItem value={DocumentVisibility.EVERYONE}>
                                  Everyone can access and view the document
                                </SelectItem>
                                <SelectItem value={DocumentVisibility.MANAGER_AND_ABOVE}>
                                  Only managers and above can access and view the document
                                </SelectItem>
                                <SelectItem value={DocumentVisibility.ADMIN}>
                                  Only admins can access and view the document
                                </SelectItem>
                              </SelectContent>
                            </Select>
                          </FormControl>
                        </FormItem>
                      )}
                    </FormRow>
                  )}
                />
              )}

              <FormField
                control={form.control}
                name="documentDateFormat"
                render={({ field, fieldState }) => (
                  <FormRow label="Default Date Format" error={fieldState.error?.message}>
                    {({ labelId, descriptionId }) => (
                      <FormItem>
                        <FormControl>
                          <Select
                            aria-describedby={descriptionId}
                            value={field.value}
                            onValueChange={field.onChange}
                          >
                            <SelectTrigger
                              aria-labelledby={labelId}
                              className={preferencesClasses.select}
                              data-testid="document-date-format-trigger"
                            >
                              <SelectValue />
                            </SelectTrigger>

                            <SelectContent>
                              {DATE_FORMATS.map((format) => (
                                <SelectItem key={format.key} value={format.value}>
                                  {format.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </FormControl>
                      </FormItem>
                    )}
                  </FormRow>
                )}
              />

              <FormField
                control={form.control}
                name="documentTimezone"
                render={({ field, fieldState }) => (
                  <FormRow label="Default Time Zone" error={fieldState.error?.message}>
                    <FormItem>
                      <FormControl>
                        <Combobox
                          triggerPlaceholder="Local timezone"
                          placeholder="Select a time zone"
                          options={TIME_ZONES}
                          value={field.value}
                          onChange={(value) => field.onChange(value)}
                          className={preferencesClasses.picker}
                          testId="document-timezone-trigger"
                        />
                      </FormControl>
                    </FormItem>
                  </FormRow>
                )}
              />

              <FormField
                control={form.control}
                name="delegateDocumentOwnership"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="Delegate Document Ownership"
                    description="Enable team API tokens to delegate document ownership to another team member."
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <FormItem>
                        <FormControl>
                          <Select
                            {...field}
                            aria-describedby={descriptionId}
                            value={field.value.toString()}
                            onValueChange={(value) => field.onChange(value === "true")}
                          >
                            <SelectTrigger
                              aria-labelledby={labelId}
                              className={preferencesClasses.select}
                            >
                              <SelectValue />
                            </SelectTrigger>

                            <SelectContent>
                              <SelectItem value="true">Yes</SelectItem>

                              <SelectItem value="false">No</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                      </FormItem>
                    )}
                  </FormRow>
                )}
              />
            </Section>

            <Section title="Signing" card>
              <FormField
                control={form.control}
                name="signatureTypes"
                render={({ field, fieldState }) => (
                  <FormRow
                    label={
                      <span className={classes.inlineCenter}>
                        Default Signature Settings
                        <DocumentSignatureSettingsTooltip />
                      </span>
                    }
                    description="Controls which signatures are allowed to be used when signing a document."
                    error={fieldState.error?.message}
                  >
                    <FormItem>
                      <FormControl>
                        <MultiSelectCombobox
                          options={Object.values(DOCUMENT_SIGNATURE_TYPES).map((option) => ({
                            label: option.label,
                            value: option.value,
                          }))}
                          selectedValues={field.value}
                          onChange={field.onChange}
                          className={preferencesClasses.picker}
                          enableSearch={false}
                          emptySelectionPlaceholder="Select signature types"
                          testId="signature-types-trigger"
                        />
                      </FormControl>
                    </FormItem>
                  </FormRow>
                )}
              />

              <FormField
                control={form.control}
                name="allowDocumentRejection"
                render={({ field, fieldState }) => (
                  <FormRow
                    label="Allow Document Rejection"
                    description="Controls whether recipients can reject documents from the signing page."
                    error={fieldState.error?.message}
                  >
                    {({ labelId, descriptionId }) => (
                      <FormItem>
                        <FormControl>
                          <Select
                            {...field}
                            aria-describedby={descriptionId}
                            value={field.value.toString()}
                            onValueChange={(value) => field.onChange(value === "true")}
                          >
                            <SelectTrigger
                              aria-labelledby={labelId}
                              className={preferencesClasses.select}
                              data-testid="allow-document-rejection-trigger"
                            >
                              <SelectValue />
                            </SelectTrigger>

                            <SelectContent>
                              <SelectItem value="true">Yes</SelectItem>

                              <SelectItem value="false">No</SelectItem>
                            </SelectContent>
                          </Select>
                        </FormControl>
                      </FormItem>
                    )}
                  </FormRow>
                )}
              />
            </Section>

            <Section title="Recipients">
              <FormField
                control={form.control}
                name="defaultRecipients"
                render={({ field }) => {
                  const recipients = field.value;

                  return (
                    <FormItem>
                      <FormLabel>Default Recipients</FormLabel>
                      <Stack gap="md">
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

                      <FormDescription>
                        Recipients that will be automatically added to new documents.
                      </FormDescription>
                    </FormItem>
                  );
                }}
              />
            </Section>

            {isAiFeaturesConfigured && (
              <Section title="AI" card>
                <FormField
                  control={form.control}
                  name="aiFeaturesEnabled"
                  render={({ field, fieldState }) => (
                    <FormRow
                      label="AI Features"
                      description="Enable AI-powered features such as automatic recipient detection. When enabled, document content will be sent to AI providers. We only use providers that do not retain data for training and prefer European regions where available."
                      error={fieldState.error?.message}
                    >
                      {({ labelId, descriptionId }) => (
                        <FormItem>
                          <FormControl>
                            <Select
                              {...field}
                              aria-describedby={descriptionId}
                              value={field.value.toString()}
                              onValueChange={(value) => field.onChange(value === "true")}
                            >
                              <SelectTrigger
                                aria-labelledby={labelId}
                                className={preferencesClasses.select}
                              >
                                <SelectValue />
                              </SelectTrigger>

                              <SelectContent>
                                <SelectItem value="true">Enabled</SelectItem>

                                <SelectItem value="false">Disabled</SelectItem>
                              </SelectContent>
                            </Select>
                          </FormControl>
                        </FormItem>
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
                  showDocumentVisibility={!isPersonalLayoutMode}
                />
              ) : undefined
            }
          />
        </Fieldset>
      </form>
    </Form>
  );
};
