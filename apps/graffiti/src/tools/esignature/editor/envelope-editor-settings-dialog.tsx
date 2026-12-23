import {
  DATE_FORMATS,
  DEFAULT_DOCUMENT_DATE_FORMAT,
  toValidDateFormat,
} from "@graffiti/shared/constants/date-formats.ts";
import {
  DOCUMENT_DISTRIBUTION_METHODS,
  DOCUMENT_SIGNATURE_TYPES,
} from "@graffiti/shared/constants/document.ts";
import { ZEnvelopeExpirationPeriod } from "@graffiti/shared/constants/envelope-expiration.ts";
import { ZEnvelopeReminderSettings } from "@graffiti/shared/constants/envelope-reminder.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE, TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { DocumentDistributionMethod } from "@graffiti/shared/records/enums.ts";
import { ZDocumentAccessAuthTypesSchema } from "@graffiti/shared/types/document-auth.ts";
import {
  DocumentEmailEvents,
  ZDocumentEmailSettingsSchema,
} from "@graffiti/shared/types/document-email.ts";
import {
  ZDocumentMetaDateFormatSchema,
  ZDocumentMetaTimezoneSchema,
} from "@graffiti/shared/types/document-meta.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { isEnvelopeEditable } from "@graffiti/shared/utils/envelope.ts";
import { isHttpUrl } from "@graffiti/shared/utils/is-http-url.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import {
  DocumentSignatureType,
  extractTeamSignatureSettings,
} from "@graffiti/shared/utils/teams.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { Notice } from "@graffiti/ui/Notice";
import {
  Button,
  Fieldset,
  Input,
  MultiSelect,
  Select,
  Text,
  TextInput,
  Textarea,
  Title,
} from "@mantine/core";
import {
  BellRingingIcon,
  EnvelopeIcon,
  GearIcon,
  InfoIcon,
  LockSimpleIcon,
  ShieldIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { DocumentEmailCheckboxes } from "~/client/settings/document-email-checkboxes";
import { DocumentSignatureSettingsTooltip } from "~/client/settings/document-signature-settings-tooltip";
import { ExpirationPeriodPicker } from "~/client/settings/expiration-period-picker";
import { ReminderSettingsPicker } from "~/client/settings/reminder-settings-picker";
import { DialogTrigger } from "~/client/ui/dialog-trigger";

import {
  DocumentGlobalAuthAccessSelect,
  DocumentGlobalAuthAccessTooltip,
} from "./document-global-auth-access-select";
import { DocumentSendEmailMessageHelper } from "./document-send-email-message-helper";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { zodFormResolver } from "./zod-form-resolver";

import classes from "./envelope-editor-settings-dialog.module.css";

const ZAddSettingsFormSchema = z.object({
  externalId: z.string().optional(),
  globalAccessAuth: z
    .array(z.union([ZDocumentAccessAuthTypesSchema, z.literal("-1")]))
    .transform((val) => (val.length === 1 && val[0] === "-1" ? [] : val))
    .optional()
    .default([]),
  meta: z.object({
    subject: z.string(),
    message: z.string(),
    timezone: ZDocumentMetaTimezoneSchema.default(DEFAULT_DOCUMENT_TIME_ZONE),
    dateFormat: ZDocumentMetaDateFormatSchema.default(DEFAULT_DOCUMENT_DATE_FORMAT),
    distributionMethod: z
      .nativeEnum(DocumentDistributionMethod)
      .optional()
      .default(DocumentDistributionMethod.EMAIL),
    redirectUrl: z
      .string()
      .optional()
      .refine((value) => value === undefined || value === "" || isHttpUrl(value), {
        message:
          "Please enter a valid URL, make sure you include http:// or https:// part of the url.",
      }),
    emailReplyTo: z.preprocess((val) => (val === "" ? undefined : val), zEmail().optional()),
    emailSettings: ZDocumentEmailSettingsSchema,
    signatureTypes: z.array(z.nativeEnum(DocumentSignatureType)).min(1, {
      message: "At least one signature type must be enabled",
    }),
    allowDocumentRejection: z.boolean(),
    envelopeExpirationPeriod: ZEnvelopeExpirationPeriod.nullish(),
    reminderSettings: ZEnvelopeReminderSettings.nullish(),
  }),
});

type EnvelopeEditorSettingsTabType = "general" | "reminders" | "notifications" | "security";

const tabs = [
  {
    id: "general",
    title: "General",
    icon: GearIcon,
    description: "Configure document settings and options before sending.",
  },
  {
    id: "reminders",
    title: "Reminders",
    icon: BellRingingIcon,
    description: "Configure signing reminder settings for the document.",
  },
  {
    id: "notifications",
    title: "Notifications",
    icon: EnvelopeIcon,
    description: "Configure notification settings for the document.",
  },
  {
    id: "security",
    title: "Security",
    icon: ShieldIcon,
    description: "Configure security settings for the document.",
  },
] as const;

// Recipient-facing notification events. These are suppressed at send time
// when distributionMethod is not EMAIL (see extractDerivedDocumentEmailSettings),
// so the UI mirrors that by disabling the matching checkboxes.
const RECIPIENT_EMAIL_EVENTS = [
  DocumentEmailEvents.RecipientSigningRequest,
  DocumentEmailEvents.RecipientSigned,
  DocumentEmailEvents.DocumentPending,
  DocumentEmailEvents.DocumentCompleted,
  DocumentEmailEvents.DocumentDeleted,
] as const;

type TAddSettingsFormSchema = z.infer<typeof ZAddSettingsFormSchema>;

type EnvelopeEditorSettingsDialogProps = {
  trigger?: React.ReactNode;
};

export const EnvelopeEditorSettingsDialog = ({ trigger }: EnvelopeEditorSettingsDialogProps) => {
  const { envelope, updateEnvelopeAsync, editorConfig } = useCurrentEnvelopeEditor();

  const { settings } = editorConfig;

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<EnvelopeEditorSettingsTabType>("general");
  const [saveError, setSaveError] = useState<string | null>(null);

  const { documentAuthOption } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
  });

  const createDefaultValues = () => {
    return {
      externalId: envelope.externalId || "",
      globalAccessAuth: documentAuthOption?.globalAccessAuth || [],
      meta: {
        subject: envelope.documentMeta.subject ?? "",
        message: envelope.documentMeta.message ?? "",
        timezone: envelope.documentMeta.timezone ?? DEFAULT_DOCUMENT_TIME_ZONE,
        dateFormat: toValidDateFormat(envelope.documentMeta.dateFormat),
        distributionMethod:
          envelope.documentMeta.distributionMethod || DocumentDistributionMethod.EMAIL,
        redirectUrl: envelope.documentMeta.redirectUrl ?? "",
        emailReplyTo: envelope.documentMeta.emailReplyTo ?? undefined,
        emailSettings: ZDocumentEmailSettingsSchema.parse(envelope.documentMeta.emailSettings),
        signatureTypes: extractTeamSignatureSettings(envelope.documentMeta),
        allowDocumentRejection: envelope.documentMeta.allowDocumentRejection,
        envelopeExpirationPeriod: envelope.documentMeta?.envelopeExpirationPeriod ?? null,
        reminderSettings: envelope.documentMeta?.reminderSettings ?? null,
      },
    };
  };

  const form = useForm<TAddSettingsFormSchema>({
    resolver: zodFormResolver<TAddSettingsFormSchema>(ZAddSettingsFormSchema),
    defaultValues: createDefaultValues(),
  });

  const isEditable = isEnvelopeEditable(envelope);
  const visibleTabs = tabs.filter((tab) => {
    if (tab.id === "notifications" && !settings?.allowConfigureDistribution) {
      return false;
    }

    if (tab.id === "reminders") {
      return Boolean(settings?.allowConfigureReminders);
    }

    return isEditable;
  });

  const emailSettings = useWatch({
    control: form.control,
    name: "meta.emailSettings",
  });
  const distributionMethod = useWatch({
    control: form.control,
    name: "meta.distributionMethod",
  });
  const isEmailDistribution = distributionMethod === DocumentDistributionMethod.EMAIL;

  const onFormSubmit = async (data: TAddSettingsFormSchema) => {
    const {
      timezone,
      dateFormat,
      redirectUrl,
      signatureTypes,
      distributionMethod,
      emailSettings,
      message,
      subject,
      emailReplyTo,
      allowDocumentRejection,
      envelopeExpirationPeriod,
      reminderSettings,
    } = data.meta;

    const parsedGlobalAccessAuth = z
      .array(ZDocumentAccessAuthTypesSchema)
      .safeParse(data.globalAccessAuth);

    setSaveError(null);

    try {
      // The server refuses every other setting once the document is sent.
      if (!isEditable) {
        await updateEnvelopeAsync({
          meta: {
            reminderSettings,
          },
        });

        setOpen(false);

        return;
      }

      await updateEnvelopeAsync({
        data: {
          externalId: data.externalId || null,
          globalAccessAuth: parsedGlobalAccessAuth.success ? parsedGlobalAccessAuth.data : [],
        },
        meta: {
          timezone,
          dateFormat,
          redirectUrl,
          message,
          subject,
          emailReplyTo,
          emailSettings,
          distributionMethod,
          drawSignatureEnabled: signatureTypes.includes(DocumentSignatureType.DRAW),
          typedSignatureEnabled: signatureTypes.includes(DocumentSignatureType.TYPE),
          uploadSignatureEnabled: signatureTypes.includes(DocumentSignatureType.UPLOAD),
          allowDocumentRejection,
          envelopeExpirationPeriod,
          reminderSettings,
        },
      });

      setOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      logger.error(error);

      setSaveError(
        "We encountered an unknown error while attempting to update the envelope. Please try again later.",
      );
    }
  };

  useEffect(() => {
    if (
      !form.formState.touchedFields.meta?.timezone &&
      isEditable &&
      !envelope.documentMeta.timezone
    ) {
      form.setValue("meta.timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    }
  }, [
    isEditable,
    form,
    form.setValue,
    form.formState.touchedFields.meta?.timezone,
    envelope.documentMeta.timezone,
  ]);

  const handleOpenChange = (value: boolean) => {
    if (form.formState.isSubmitting) {
      return;
    }

    if (value) {
      form.reset(createDefaultValues());
      setActiveTab(visibleTabs[0]?.id ?? "general");
      setSaveError(null);
    }

    setOpen(value);
  };

  const selectedTab = visibleTabs.find((tab) => tab.id === activeTab) ?? visibleTabs[0];

  if (!selectedTab || !settings) {
    return null;
  }

  return (
    <>
      <DialogTrigger onOpen={() => handleOpenChange(true)}>
        {trigger ?? (
          <Button className={classes.trigger} variant="default">
            Settings
          </Button>
        )}
      </DialogTrigger>

      <Dialog
        opened={open}
        onClose={() => handleOpenChange(false)}
        size="lg"
        icon={GearIcon}
        title="Document Settings"
        error={saveError}
        onSubmit={form.handleSubmit(onFormSubmit)}
        footer={
          <>
            <Button
              variant="default"
              disabled={form.formState.isSubmitting}
              onClick={() => handleOpenChange(false)}
            >
              Cancel
            </Button>

            <Button type="submit" loading={form.formState.isSubmitting}>
              Update
            </Button>
          </>
        }
      >
        <FormSection>
          <div className={classes.layout}>
            <nav className={classes.tabs}>
              {visibleTabs.map((tab) => (
                <Button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  variant="subtle"
                  color="gray"
                  data-active={selectedTab.id === tab.id || undefined}
                  className={classes.tab}
                  leftSection={<tab.icon size={20} />}
                >
                  {tab.title}
                </Button>
              ))}
            </nav>

            <div className={classes.main}>
              <div data-testid="envelope-editor-settings-dialog-header">
                <Title order={3} size="h5">
                  {selectedTab.title}
                </Title>
                <Text size="sm" c="dimmed">
                  {selectedTab.description}
                </Text>
              </div>

              <Fieldset
                variant="unstyled"
                className={classes.fields}
                disabled={form.formState.isSubmitting}
                key={selectedTab.id}
              >
                {match({ activeTab: selectedTab.id, settings })
                  .with({ activeTab: "general" }, () => (
                    <>
                      {settings.allowConfigureSignatureTypes && (
                        <Controller
                          control={form.control}
                          name="meta.signatureTypes"
                          render={({ field, fieldState }) => (
                            <MultiSelect
                              label={
                                <>
                                  Allowed Signature Types <DocumentSignatureSettingsTooltip />
                                </>
                              }
                              labelProps={{ className: classes.label }}
                              error={fieldState.error?.message}
                              data={Object.values(DOCUMENT_SIGNATURE_TYPES).map(
                                ({ label, value }) => ({ label, value }),
                              )}
                              value={field.value}
                              onChange={field.onChange}
                              placeholder={
                                field.value.length > 0 ? undefined : "Select signature types"
                              }
                            />
                          )}
                        />
                      )}

                      {settings.allowConfigureDocumentRejection && (
                        <Controller
                          control={form.control}
                          name="meta.allowDocumentRejection"
                          render={({ field, fieldState }) => (
                            <Select
                              label={
                                <>
                                  Allow Document Rejection{" "}
                                  <HelpTip
                                    label="About document rejection"
                                    icon={InfoIcon}
                                    size={16}
                                  >
                                    Controls whether recipients can reject the document from the
                                    signing page.
                                  </HelpTip>
                                </>
                              }
                              labelProps={{ className: classes.label }}
                              error={fieldState.error?.message}
                              allowDeselect={false}
                              data={[
                                { value: "true", label: "Yes" },
                                { value: "false", label: "No" },
                              ]}
                              value={field.value ? "true" : "false"}
                              onChange={(value) => {
                                if (value !== null) {
                                  field.onChange(value === "true");
                                }
                              }}
                              data-testid="allow-document-rejection-trigger"
                            />
                          )}
                        />
                      )}

                      {settings.allowConfigureDateFormat && (
                        <Controller
                          control={form.control}
                          name="meta.dateFormat"
                          render={({ field, fieldState }) => (
                            <Select
                              label="Date Format"
                              error={fieldState.error?.message}
                              allowDeselect={false}
                              data={DATE_FORMATS.map((format) => ({
                                value: format.value,
                                label: format.label,
                              }))}
                              value={field.value}
                              onChange={field.onChange}
                            />
                          )}
                        />
                      )}

                      {settings.allowConfigureTimezone && (
                        <Controller
                          control={form.control}
                          name="meta.timezone"
                          render={({ field, fieldState }) => (
                            <Select
                              label="Time Zone"
                              error={fieldState.error?.message}
                              data={TIME_ZONES}
                              searchable
                              allowDeselect={false}
                              nothingFoundMessage="No time zones found"
                              value={field.value}
                              onChange={(value) => value && field.onChange(value)}
                            />
                          )}
                        />
                      )}

                      <Controller
                        control={form.control}
                        name="externalId"
                        render={({ field, fieldState }) => (
                          <TextInput
                            label={
                              <>
                                External ID{" "}
                                <HelpTip label="About external IDs" icon={InfoIcon} size={16}>
                                  Add an external ID to the document. This can be used to identify
                                  the document in external systems.
                                </HelpTip>
                              </>
                            }
                            labelProps={{ className: classes.label }}
                            error={fieldState.error?.message}
                            {...field}
                          />
                        )}
                      />

                      <Controller
                        control={form.control}
                        name="meta.redirectUrl"
                        render={({ field, fieldState }) => (
                          <TextInput
                            label={
                              <>
                                Redirect URL{" "}
                                <HelpTip label="About the redirect URL" icon={InfoIcon} size={16}>
                                  Add a URL to redirect the user to once the document is signed
                                </HelpTip>
                              </>
                            }
                            labelProps={{ className: classes.label }}
                            error={fieldState.error?.message}
                            {...field}
                          />
                        )}
                      />
                      {settings.allowConfigureDistribution && (
                        <Controller
                          control={form.control}
                          name="meta.distributionMethod"
                          render={({ field }) => (
                            <Select
                              label={
                                <>
                                  Document Distribution Method{" "}
                                  <HelpTip
                                    label="About document Distribution Method"
                                    icon={InfoIcon}
                                    size={16}
                                  >
                                    <div className={classes.tooltipWide}>
                                      <h2>
                                        <strong>Document Distribution Method</strong>
                                      </h2>
                                      <p>
                                        This is how the document will reach the recipients once the
                                        document is ready for signing.
                                      </p>
                                      <ul className={classes.tooltipList}>
                                        <li>
                                          <strong>Email</strong> - The recipient will be emailed the
                                          document to sign, approve, etc.
                                        </li>
                                        <li>
                                          <strong>None</strong> - We will generate links which you
                                          can send to the recipients manually.
                                        </li>
                                      </ul>
                                      <strong>Note</strong> - If you use Links in combination with
                                      direct templates, you will need to manually send the links to
                                      the remaining recipients.
                                    </div>
                                  </HelpTip>
                                </>
                              }
                              labelProps={{ className: classes.label }}
                              allowDeselect={false}
                              data={Object.values(DOCUMENT_DISTRIBUTION_METHODS).map(
                                ({ value, description }) => ({ value, label: description }),
                              )}
                              {...field}
                              onChange={field.onChange}
                              data-testid="documentDistributionMethodSelectValue"
                            />
                          )}
                        />
                      )}

                      {settings.allowConfigureExpirationPeriod && (
                        <Controller
                          control={form.control}
                          name="meta.envelopeExpirationPeriod"
                          render={({ field, fieldState }) => (
                            <Input.Wrapper
                              label={
                                <>
                                  Expiration
                                  <HelpTip label="About expiry" icon={InfoIcon} size={16}>
                                    How long recipients have to complete this document after it is
                                    sent. Uses the team default when set to inherit.
                                  </HelpTip>
                                </>
                              }
                              labelProps={{ className: classes.label }}
                              error={fieldState.error?.message}
                            >
                              <ExpirationPeriodPicker
                                value={field.value}
                                onChange={field.onChange}
                              />
                            </Input.Wrapper>
                          )}
                        />
                      )}
                    </>
                  ))
                  .with(
                    { activeTab: "reminders", settings: { allowConfigureReminders: true } },
                    () => (
                      <Controller
                        control={form.control}
                        name="meta.reminderSettings"
                        render={({ field, fieldState }) => (
                          <Input.Wrapper
                            label={
                              <>
                                Signing Reminders
                                <HelpTip label="About reminders" icon={InfoIcon} size={16}>
                                  Configure when and how often reminder emails are sent to
                                  recipients who have not yet completed signing. Uses the team
                                  default when set to inherit.
                                </HelpTip>
                              </>
                            }
                            labelProps={{ className: classes.label }}
                            error={fieldState.error?.message}
                          >
                            <ReminderSettingsPicker value={field.value} onChange={field.onChange} />
                          </Input.Wrapper>
                        )}
                      />
                    ),
                  )
                  .with(
                    { activeTab: "notifications", settings: { allowConfigureDistribution: true } },
                    () => (
                      <>
                        {settings.allowConfigureEmailReplyTo && (
                          <Controller
                            control={form.control}
                            name="meta.emailReplyTo"
                            render={({ field, fieldState }) => (
                              <TextInput
                                label={
                                  <>
                                    Reply To Email{" "}
                                    <span className={classes.optional}>(Optional)</span>
                                  </>
                                }
                                error={fieldState.error?.message}
                                {...field}
                                disabled={!isEmailDistribution}
                              />
                            )}
                          />
                        )}

                        <Controller
                          control={form.control}
                          name="meta.subject"
                          render={({ field, fieldState }) => (
                            <TextInput
                              label={
                                <>
                                  Subject <span className={classes.optional}>(Optional)</span>
                                </>
                              }
                              error={fieldState.error?.message}
                              {...field}
                              disabled={!isEmailDistribution}
                            />
                          )}
                        />

                        <Controller
                          control={form.control}
                          name="meta.message"
                          render={({ field, fieldState }) => (
                            <Textarea
                              label={
                                <>
                                  Message <span className={classes.optional}>(Optional)</span>
                                  <HelpTip
                                    label="About message variables"
                                    icon={InfoIcon}
                                    size={16}
                                  >
                                    <div className={classes.tooltipPadded}>
                                      <DocumentSendEmailMessageHelper />
                                    </div>
                                  </HelpTip>
                                </>
                              }
                              labelProps={{ className: classes.label }}
                              error={fieldState.error?.message}
                              classNames={{ input: classes.message }}
                              {...field}
                              disabled={!isEmailDistribution}
                            />
                          )}
                        />

                        <DocumentEmailCheckboxes
                          value={emailSettings}
                          onChange={(value) => form.setValue("meta.emailSettings", value)}
                          hiddenEvents={isEmailDistribution ? undefined : RECIPIENT_EMAIL_EVENTS}
                        />

                        {!isEmailDistribution && (
                          <Notice tone="warning">
                            Email distribution needs to be enabled in the general settings tab to
                            configure recipient email related settings.
                          </Notice>
                        )}
                      </>
                    ),
                  )
                  .with({ activeTab: "security" }, () => (
                    <>
                      <Controller
                        control={form.control}
                        name="globalAccessAuth"
                        render={({ field, fieldState }) => (
                          <Input.Wrapper
                            label={
                              <>
                                Document access
                                <DocumentGlobalAuthAccessTooltip />
                              </>
                            }
                            labelProps={{ className: classes.label }}
                            error={fieldState.error?.message}
                          >
                            <DocumentGlobalAuthAccessSelect
                              value={field.value}
                              disabled={field.disabled}
                              onValueChange={field.onChange}
                            />
                          </Input.Wrapper>
                        )}
                      />
                    </>
                  ))
                  .otherwise(() => null)}

                {!isEditable && (
                  <Notice tone="info" icon={LockSimpleIcon}>
                    The document has been sent, so only its reminders can still change.
                  </Notice>
                )}
              </Fieldset>
            </div>
          </div>
        </FormSection>
      </Dialog>
    </>
  );
};
