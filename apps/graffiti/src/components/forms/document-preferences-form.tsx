import { DocumentVisibility } from '@graffiti/db/enums';
import type { RecipientRole } from '@graffiti/db/enums';
import type { TeamGlobalSettings } from '@graffiti/db/types';
import { useCurrentOrganisation } from '@graffiti/lib/client-only/providers/organisation';
import { useSession } from '@graffiti/lib/client-only/providers/session';
import { IS_AI_FEATURES_CONFIGURED } from '@graffiti/lib/constants/app';
import { DATE_FORMATS } from '@graffiti/lib/constants/date-formats';
import { DOCUMENT_SIGNATURE_TYPES, DocumentSignatureType } from '@graffiti/lib/constants/document';
import { TIME_ZONES } from '@graffiti/lib/constants/time-zones';
import type { TDefaultRecipients } from '@graffiti/lib/types/default-recipients';
import { ZDefaultRecipientsSchema } from '@graffiti/lib/types/default-recipients';
import { ZDocumentMetaDateFormatSchema } from '@graffiti/lib/types/document-meta';
import type { TDocumentMetaDateFormat } from '@graffiti/lib/types/document-meta';
import { generateDefaultOrganisationSettings, isPersonalLayout } from '@graffiti/lib/utils/organisations';
import { recipientAbbreviation } from '@graffiti/lib/utils/recipient-formatter';
import { extractTeamSignatureSettings, generateDefaultTeamSettings } from '@graffiti/lib/utils/teams';
import { DocumentSignatureSettingsTooltip } from '@graffiti/ui/components/document/document-signature-settings-tooltip';
import { RecipientRoleSelect } from '@graffiti/ui/components/recipient/recipient-role-select';
import { AvatarWithText } from '@graffiti/ui/primitives/avatar';
import { Combobox } from '@graffiti/ui/primitives/combobox';
import { Form, FormControl, FormDescription, FormField, FormMessage } from '@graffiti/ui/primitives/form/form';
import { MultiSelectCombobox } from '@graffiti/ui/primitives/multi-select-combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@graffiti/ui/primitives/select';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { DocumentPreferencesResetDialog } from '~/components/dialogs/document-preferences-reset-dialog';
import { useOptionalCurrentTeam } from '~/providers/team';
import { DefaultRecipientsMultiSelectCombobox } from '../general/default-recipients-multiselect-combobox';
import { FormStickySaveBar } from './form-sticky-save-bar';
import { InheritableField } from './inheritable-field';

/**
 * Can't infer this from the schema since we need to keep the schema inside the component to allow
 * it to be dynamic.
 */
export type TDocumentPreferencesFormSchema = {
  documentVisibility: DocumentVisibility | null;
  documentTimezone: string | null;
  documentDateFormat: TDocumentMetaDateFormat | null;
  signatureTypes: Array<DocumentSignatureType>;
  defaultRecipients: TDefaultRecipients | null;
  delegateDocumentOwnership: boolean | null;
  allowDocumentRejection: boolean | null;
  aiFeaturesEnabled: boolean | null;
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
  canInherit: boolean;
  onFormSubmit: (data: TDocumentPreferencesFormSchema) => Promise<void>;
};

const getDocumentPreferencesFormValues = (settings: SettingsSubset): TDocumentPreferencesFormSchema => {
  const parsedDocumentDateFormat = ZDocumentMetaDateFormatSchema.safeParse(settings.documentDateFormat);

  return {
    documentVisibility: settings.documentVisibility,
    documentTimezone: settings.documentTimezone,
    documentDateFormat: parsedDocumentDateFormat.success ? parsedDocumentDateFormat.data : null,
    signatureTypes: extractTeamSignatureSettings({ ...settings }),
    defaultRecipients: settings.defaultRecipients ? ZDefaultRecipientsSchema.parse(settings.defaultRecipients) : null,
    delegateDocumentOwnership: settings.delegateDocumentOwnership,
    allowDocumentRejection: settings.allowDocumentRejection,
    aiFeaturesEnabled: settings.aiFeaturesEnabled,
  };
};

export const DocumentPreferencesForm = ({ settings, onFormSubmit, canInherit }: DocumentPreferencesFormProps) => {
  const { organisations } = useSession();
  const currentOrganisation = useCurrentOrganisation();
  const optionalTeam = useOptionalCurrentTeam();

  const isAiFeaturesConfigured = IS_AI_FEATURES_CONFIGURED();

  const isPersonalLayoutMode = isPersonalLayout(organisations);

  const ZDocumentPreferencesFormSchema = z.object({
    documentVisibility: z.nativeEnum(DocumentVisibility).nullable(),
    documentTimezone: z.string().nullable(),
    documentDateFormat: ZDocumentMetaDateFormatSchema.nullable(),
    signatureTypes: z.array(z.nativeEnum(DocumentSignatureType)).min(canInherit ? 0 : 1, {
      message: 'At least one signature type must be enabled',
    }),
    defaultRecipients: ZDefaultRecipientsSchema.nullable(),
    delegateDocumentOwnership: z.boolean().nullable(),
    allowDocumentRejection: z.boolean().nullable(),
    aiFeaturesEnabled: z.boolean().nullable(),
  });

  const defaultValues = getDocumentPreferencesFormValues(settings);
  const defaultSettings = canInherit ? generateDefaultTeamSettings() : generateDefaultOrganisationSettings();
  const baseResetValues = getDocumentPreferencesFormValues(defaultSettings);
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
                <InheritableField
                  className="flex-1"
                  canInherit={canInherit}
                  isInherited={field.value === null}
                  label="Default Document Visibility"
                  testId="document-visibility"
                >
                  <FormControl>
                    <Select
                      {...field}
                      value={field.value === null ? '-1' : field.value}
                      onValueChange={(value) => field.onChange(value === '-1' ? null : value)}
                    >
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

                        {canInherit && <SelectItem value="-1">Inherit from organisation</SelectItem>}
                      </SelectContent>
                    </Select>
                  </FormControl>

                  <FormDescription>Controls the default visibility of an uploaded document.</FormDescription>
                </InheritableField>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="documentDateFormat"
            render={({ field }) => (
              <InheritableField
                canInherit={canInherit}
                isInherited={field.value === null}
                label="Default Date Format"
                testId="document-date-format"
              >
                <FormControl>
                  <Select
                    value={field.value === null ? '-1' : field.value}
                    onValueChange={(value) => field.onChange(value === '-1' ? null : value)}
                  >
                    <SelectTrigger data-testid="document-date-format-trigger">
                      <SelectValue />
                    </SelectTrigger>

                    <SelectContent>
                      {DATE_FORMATS.map((format) => (
                        <SelectItem key={format.key} value={format.value}>
                          {format.label}
                        </SelectItem>
                      ))}

                      {canInherit && <SelectItem value="-1">Inherit from organisation</SelectItem>}
                    </SelectContent>
                  </Select>
                </FormControl>

                <FormMessage />
              </InheritableField>
            )}
          />

          <FormField
            control={form.control}
            name="documentTimezone"
            render={({ field }) => (
              <InheritableField
                canInherit={canInherit}
                isInherited={field.value === null}
                label="Default Time Zone"
                testId="document-timezone"
              >
                <FormControl>
                  <Combobox
                    triggerPlaceholder={canInherit ? 'Inherit from organisation' : 'Local timezone'}
                    placeholder="Select a time zone"
                    options={TIME_ZONES}
                    value={field.value}
                    onChange={(value) => field.onChange(value)}
                    testId="document-timezone-trigger"
                  />
                </FormControl>

                <FormMessage />
              </InheritableField>
            )}
          />

          <FormField
            control={form.control}
            name="signatureTypes"
            render={({ field }) => (
              <InheritableField
                className="flex-1"
                canInherit={canInherit}
                isInherited={canInherit && (field.value === null || field.value.length === 0)}
                label={
                  <span className="flex flex-row items-center">
                    Default Signature Settings
                    <DocumentSignatureSettingsTooltip />
                  </span>
                }
                testId="signature-types"
              >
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
                    emptySelectionPlaceholder={canInherit ? 'Inherit from organisation' : 'Select signature types'}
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
              </InheritableField>
            )}
          />

          <FormField
            control={form.control}
            name="defaultRecipients"
            render={({ field }) => {
              const recipients = field.value ?? [];

              return (
                <InheritableField
                  className="flex-1"
                  canInherit={canInherit}
                  isInherited={field.value === null}
                  label="Default Recipients"
                  testId="default-recipients"
                >
                  {canInherit && (
                    <Select
                      value={field.value === null ? '-1' : '0'}
                      onValueChange={(value) => field.onChange(value === '-1' ? null : [])}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="-1">Inherit from organisation</SelectItem>
                        <SelectItem value="0">Override organisation settings</SelectItem>
                      </SelectContent>
                    </Select>
                  )}

                  {(field.value !== null || !canInherit) && (
                    <div className="space-y-4">
                      <DefaultRecipientsMultiSelectCombobox
                        listValues={recipients}
                        onChange={field.onChange}
                        organisationId={!canInherit ? currentOrganisation.id : undefined}
                        teamId={canInherit ? optionalTeam?.id : undefined}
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
                  )}

                  <FormDescription>Recipients that will be automatically added to new documents.</FormDescription>
                </InheritableField>
              );
            }}
          />

          <FormField
            control={form.control}
            name="delegateDocumentOwnership"
            render={({ field }) => (
              <InheritableField
                className="flex-1"
                canInherit={canInherit}
                isInherited={field.value === null}
                label="Delegate Document Ownership"
                testId="delegate-document-ownership"
              >
                <Select
                  {...field}
                  value={field.value === null ? '-1' : field.value.toString()}
                  onValueChange={(value) => field.onChange(value === 'true' ? true : value === 'false' ? false : null)}
                >
                  <SelectTrigger className="bg-background text-muted-foreground">
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    <SelectItem value="true">Yes</SelectItem>

                    <SelectItem value="false">No</SelectItem>

                    {canInherit && <SelectItem value="-1">Inherit from organisation</SelectItem>}
                  </SelectContent>
                </Select>

                <FormDescription>
                  Enable team API tokens to delegate document ownership to another team member.
                </FormDescription>
              </InheritableField>
            )}
          />

          <FormField
            control={form.control}
            name="allowDocumentRejection"
            render={({ field }) => (
              <InheritableField
                className="flex-1"
                canInherit={canInherit}
                isInherited={field.value === null}
                label="Allow Document Rejection"
                testId="allow-document-rejection"
              >
                <FormControl>
                  <Select
                    {...field}
                    value={field.value === null ? '-1' : field.value.toString()}
                    onValueChange={(value) =>
                      field.onChange(value === 'true' ? true : value === 'false' ? false : null)
                    }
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

                      {canInherit && <SelectItem value="-1">Inherit from organisation</SelectItem>}
                    </SelectContent>
                  </Select>
                </FormControl>

                <FormDescription>
                  Controls whether recipients can reject documents from the signing page.
                </FormDescription>
              </InheritableField>
            )}
          />

          {isAiFeaturesConfigured && (
            <FormField
              control={form.control}
              name="aiFeaturesEnabled"
              render={({ field }) => (
                <InheritableField
                  className="flex-1"
                  canInherit={canInherit}
                  isInherited={field.value === null}
                  label="AI Features"
                  testId="ai-features-enabled"
                >
                  <FormControl>
                    <Select
                      {...field}
                      value={field.value === null ? '-1' : field.value.toString()}
                      onValueChange={(value) =>
                        field.onChange(value === 'true' ? true : value === 'false' ? false : null)
                      }
                    >
                      <SelectTrigger className="bg-background text-muted-foreground">
                        <SelectValue />
                      </SelectTrigger>

                      <SelectContent>
                        <SelectItem value="true">Enabled</SelectItem>

                        <SelectItem value="false">Disabled</SelectItem>

                        {canInherit && <SelectItem value="-1">Inherit from organisation</SelectItem>}
                      </SelectContent>
                    </Select>
                  </FormControl>

                  <FormDescription>
                    Enable AI-powered features such as automatic recipient detection. When enabled, document content
                    will be sent to AI providers. We only use providers that do not retain data for training and prefer
                    European regions where available.
                  </FormDescription>
                </InheritableField>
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
