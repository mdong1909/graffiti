import { DocumentVisibility } from '@graffiti/db/enums';
import type { RecipientRole } from '@graffiti/db/enums';
import type { TeamGlobalSettings } from '@graffiti/db/types';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { IS_AI_FEATURES_CONFIGURED } from '@graffiti/lib/constants/app';
import { DATE_FORMATS, DEFAULT_DOCUMENT_DATE_FORMAT } from '@graffiti/lib/constants/date-formats';
import { DOCUMENT_SIGNATURE_TYPES, DocumentSignatureType } from '@graffiti/lib/constants/document';
import { TIME_ZONES } from '@graffiti/lib/constants/time-zones';
import type { TDefaultRecipients } from '@graffiti/lib/types/default-recipients';
import { ZDefaultRecipientsSchema } from '@graffiti/lib/types/default-recipients';
import { ZDocumentMetaDateFormatSchema } from '@graffiti/lib/types/document-meta';
import type { TDocumentMetaDateFormat } from '@graffiti/lib/types/document-meta';
import { recipientAbbreviation } from '@graffiti/lib/utils/recipient-formatter';
import { extractTeamSignatureSettings, generateDefaultTeamSettings, isPersonalLayout } from '@graffiti/lib/utils/teams';
import { DocumentSignatureSettingsTooltip } from '@graffiti/ui/components/document/document-signature-settings-tooltip';
import { RecipientRoleSelect } from '@graffiti/ui/components/recipient/recipient-role-select';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Combobox } from '@graffiti/ui/primitives/combobox';
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@graffiti/ui/primitives/form/form';
import { MultiSelectCombobox } from '@graffiti/ui/primitives/multi-select-combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DocumentPreferencesResetDialog } from '~/components/dialogs/document-preferences-reset-dialog';
import { useCurrentTeam } from '~/providers/team';
import { DefaultRecipientsMultiSelectCombobox } from '../general/default-recipients-multiselect-combobox';
import { FormStickySaveBar } from './form-sticky-save-bar';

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
  | 'documentVisibility'
  | 'documentTimezone'
  | 'documentDateFormat'
  | 'typedSignatureEnabled'
  | 'uploadSignatureEnabled'
  | 'drawSignatureEnabled'
  | 'defaultRecipients'
  | 'delegateDocumentOwnership'
  | 'allowDocumentRejection'
  | 'aiFeaturesEnabled'
>;

export type DocumentPreferencesFormProps = {
  settings: SettingsSubset;
  onFormSubmit: (data: TDocumentPreferencesFormSchema) => Promise<void>;
};

const getDocumentPreferencesFormValues = (settings: SettingsSubset): TDocumentPreferencesFormSchema => {
  const parsedDocumentDateFormat = ZDocumentMetaDateFormatSchema.safeParse(settings.documentDateFormat);

  return {
    documentVisibility: settings.documentVisibility,
    documentTimezone: settings.documentTimezone,
    documentDateFormat: parsedDocumentDateFormat.success ? parsedDocumentDateFormat.data : DEFAULT_DOCUMENT_DATE_FORMAT,
    signatureTypes: extractTeamSignatureSettings({ ...settings }),
    defaultRecipients: settings.defaultRecipients ? ZDefaultRecipientsSchema.parse(settings.defaultRecipients) : [],
    delegateDocumentOwnership: settings.delegateDocumentOwnership,
    allowDocumentRejection: settings.allowDocumentRejection,
    aiFeaturesEnabled: settings.aiFeaturesEnabled,
  };
};

export const DocumentPreferencesForm = ({ settings, onFormSubmit }: DocumentPreferencesFormProps) => {
  const { teams } = useSession();
  const team = useCurrentTeam();

  const isAiFeaturesConfigured = IS_AI_FEATURES_CONFIGURED();

  const isPersonalLayoutMode = isPersonalLayout(teams);

  const ZDocumentPreferencesFormSchema = z.object({
    documentVisibility: z.nativeEnum(DocumentVisibility),
    documentTimezone: z.string().nullable(),
    documentDateFormat: ZDocumentMetaDateFormatSchema,
    signatureTypes: z.array(z.nativeEnum(DocumentSignatureType)).min(1, {
      message: 'At least one signature type must be enabled',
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
    aiFeaturesEnabled: isAiFeaturesConfigured ? baseResetValues.aiFeaturesEnabled : defaultValues.aiFeaturesEnabled,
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
      // The page handler surfaces its own error toast. Keep the form dirty so
      // the save bar stays visible and the user can retry.
      return;
    }

    form.reset(data);
  });

  return (
    <Form {...form}>
      <form onSubmit={handleFormSubmit}>
        <fieldset className="flex h-full flex-col gap-y-6" disabled={form.formState.isSubmitting}>
          {!isPersonalLayoutMode && (
            <FormField
              control={form.control}
              name="documentVisibility"
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormLabel>Default Document Visibility</FormLabel>
                  <FormControl>
                    <Select {...field} value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger
                        className="bg-background text-muted-foreground"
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

                  <FormDescription>Controls the default visibility of an uploaded document.</FormDescription>
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="documentDateFormat"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Default Date Format</FormLabel>
                <FormControl>
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger data-testid="document-date-format-trigger">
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

                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="documentTimezone"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Default Time Zone</FormLabel>
                <FormControl>
                  <Combobox
                    triggerPlaceholder="Local timezone"
                    placeholder="Select a time zone"
                    options={TIME_ZONES}
                    value={field.value}
                    onChange={(value) => field.onChange(value)}
                    testId="document-timezone-trigger"
                  />
                </FormControl>

                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="signatureTypes"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormLabel>
                  <span className="flex flex-row items-center">
                    Default Signature Settings
                    <DocumentSignatureSettingsTooltip />
                  </span>
                </FormLabel>
                <FormControl>
                  <MultiSelectCombobox
                    options={Object.values(DOCUMENT_SIGNATURE_TYPES).map((option) => ({
                      label: option.label,
                      value: option.value,
                    }))}
                    selectedValues={field.value}
                    onChange={field.onChange}
                    className="w-full bg-background"
                    enableSearch={false}
                    emptySelectionPlaceholder="Select signature types"
                    testId="signature-types-trigger"
                  />
                </FormControl>

                {form.formState.errors.signatureTypes ? (
                  <FormMessage />
                ) : (
                  <FormDescription>
                    Controls which signatures are allowed to be used when signing a document.
                  </FormDescription>
                )}
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="defaultRecipients"
            render={({ field }) => {
              const recipients = field.value;

              return (
                <FormItem className="flex-1">
                  <FormLabel>Default Recipients</FormLabel>
                  <div className="space-y-4">
                    <DefaultRecipientsMultiSelectCombobox
                      listValues={recipients}
                      onChange={field.onChange}
                      teamId={team.id}
                    />

                    {recipients.map((recipient, index) => {
                      return (
                        <div
                          key={recipient.email}
                          className="flex items-center justify-between gap-3 rounded-lg border p-3"
                        >
                          <AvatarWithText
                            avatarFallback={recipientAbbreviation(recipient)}
                            primaryText={
                              <span className="font-medium text-sm">{recipient.name || recipient.email}</span>
                            }
                            secondaryText={
                              recipient.name ? (
                                <span className="text-muted-foreground text-xs">{recipient.email}</span>
                              ) : undefined
                            }
                            className="flex-1"
                          />
                          <div className="flex items-center gap-2">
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
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <FormDescription>Recipients that will be automatically added to new documents.</FormDescription>
                </FormItem>
              );
            }}
          />

          <FormField
            control={form.control}
            name="delegateDocumentOwnership"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormLabel>Delegate Document Ownership</FormLabel>
                <Select
                  {...field}
                  value={field.value.toString()}
                  onValueChange={(value) => field.onChange(value === 'true')}
                >
                  <SelectTrigger className="bg-background text-muted-foreground">
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="true">Yes</SelectItem>

                    <SelectItem value="false">No</SelectItem>
                  </SelectContent>
                </Select>

                <FormDescription>
                  Enable team API tokens to delegate document ownership to another team member.
                </FormDescription>
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="allowDocumentRejection"
            render={({ field }) => (
              <FormItem className="flex-1">
                <FormLabel>Allow Document Rejection</FormLabel>
                <FormControl>
                  <Select
                    {...field}
                    value={field.value.toString()}
                    onValueChange={(value) => field.onChange(value === 'true')}
                  >
                    <SelectTrigger
                      className="bg-background text-muted-foreground"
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

                <FormDescription>
                  Controls whether recipients can reject documents from the signing page.
                </FormDescription>
              </FormItem>
            )}
          />

          {isAiFeaturesConfigured && (
            <FormField
              control={form.control}
              name="aiFeaturesEnabled"
              render={({ field }) => (
                <FormItem className="flex-1">
                  <FormLabel>AI Features</FormLabel>
                  <FormControl>
                    <Select
                      {...field}
                      value={field.value.toString()}
                      onValueChange={(value) => field.onChange(value === 'true')}
                    >
                      <SelectTrigger className="bg-background text-muted-foreground">
                        <SelectValue />
                      </SelectTrigger>

                      <SelectContent>
                        <SelectItem value="true">Enabled</SelectItem>

                        <SelectItem value="false">Disabled</SelectItem>
                      </SelectContent>
                    </Select>
                  </FormControl>

                  <FormDescription>
                    Enable AI-powered features such as automatic recipient detection. When enabled, document content
                    will be sent to AI providers. We only use providers that do not retain data for training and prefer
                    European regions where available.
                  </FormDescription>
                </FormItem>
              )}
            />
          )}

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
        </fieldset>
      </form>
    </Form>
  );
};
