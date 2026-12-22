import {
  DocumentDistributionMethod,
  DocumentVisibility,
  EnvelopeType,
  RecipientRole,
  SendStatus,
} from "@graffiti/db/enums";
import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import {
  DATE_FORMATS,
  DEFAULT_DOCUMENT_DATE_FORMAT,
  toValidDateFormat,
} from "@graffiti/lib/constants/date-formats";
import {
  DOCUMENT_DISTRIBUTION_METHODS,
  DOCUMENT_SIGNATURE_TYPES,
} from "@graffiti/lib/constants/document";
import { ZEnvelopeExpirationPeriod } from "@graffiti/lib/constants/envelope-expiration";
import { ZEnvelopeReminderSettings } from "@graffiti/lib/constants/envelope-reminder";
import { DEFAULT_DOCUMENT_TIME_ZONE, TIME_ZONES } from "@graffiti/lib/constants/time-zones";
import { AppError } from "@graffiti/lib/errors/app-error";
import {
  ZDocumentAccessAuthTypesSchema,
  ZDocumentActionAuthTypesSchema,
} from "@graffiti/lib/types/document-auth";
import {
  DocumentEmailEvents,
  ZDocumentEmailSettingsSchema,
} from "@graffiti/lib/types/document-email";
import {
  ZDocumentMetaDateFormatSchema,
  ZDocumentMetaTimezoneSchema,
} from "@graffiti/lib/types/document-meta";
import { extractDocumentAuthMethods } from "@graffiti/lib/utils/document-auth";
import { isHttpUrl } from "@graffiti/lib/utils/is-http-url";
import { logger } from "@graffiti/lib/utils/logger";
import {
  canAccessTeamDocument,
  DocumentSignatureType,
  extractTeamSignatureSettings,
} from "@graffiti/lib/utils/teams";
import { zEmail } from "@graffiti/lib/utils/zod";
import { DocumentEmailCheckboxes } from "@graffiti/ui/components/document/document-email-checkboxes";
import {
  DocumentGlobalAuthAccessSelect,
  DocumentGlobalAuthAccessTooltip,
} from "@graffiti/ui/components/document/document-global-auth-access-select";
import {
  DocumentGlobalAuthActionSelect,
  DocumentGlobalAuthActionTooltip,
} from "@graffiti/ui/components/document/document-global-auth-action-select";
import { DocumentSendEmailMessageHelper } from "@graffiti/ui/components/document/document-send-email-message-helper";
import { DocumentSignatureSettingsTooltip } from "@graffiti/ui/components/document/document-signature-settings-tooltip";
import {
  DocumentVisibilitySelect,
  DocumentVisibilityTooltip,
} from "@graffiti/ui/components/document/document-visibility-select";
import { ExpirationPeriodPicker } from "@graffiti/ui/components/document/expiration-period-picker";
import { ReminderSettingsPicker } from "@graffiti/ui/components/document/reminder-settings-picker";
import { Button } from "@graffiti/ui/primitives/button";
import { CardDescription, CardHeader, CardTitle } from "@graffiti/ui/primitives/card";
import { Combobox } from "@graffiti/ui/primitives/combobox";
import { ControlNote } from "@graffiti/ui/primitives/control-note";
import type { DialogProps } from "@graffiti/ui/primitives/dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@graffiti/ui/primitives/dialog";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@graffiti/ui/primitives/form/form";
import { Input } from "@graffiti/ui/primitives/input";
import { MultiSelectCombobox } from "@graffiti/ui/primitives/multi-select-combobox";
import { Notice } from "@graffiti/ui/primitives/notice";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@graffiti/ui/primitives/select";
import { Textarea } from "@graffiti/ui/primitives/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import {
  BellRingingIcon,
  EnvelopeIcon,
  GearIcon,
  InfoIcon,
  ShieldIcon,
} from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { useCurrentTeam } from "~/providers/team";
import { zodFormResolver } from "~/utils/zod-form-resolver";

import classes from "./envelope-editor-settings-dialog.module.css";

const ZAddSettingsFormSchema = z.object({
  externalId: z.string().optional(),
  visibility: z.nativeEnum(DocumentVisibility).optional(),
  globalAccessAuth: z
    .array(z.union([ZDocumentAccessAuthTypesSchema, z.literal("-1")]))
    .transform((val) => (val.length === 1 && val[0] === "-1" ? [] : val))
    .optional()
    .default([]),
  globalActionAuth: z.array(ZDocumentActionAuthTypesSchema).optional().default([]),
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
  DocumentEmailEvents.RecipientRemoved,
  DocumentEmailEvents.RecipientSigned,
  DocumentEmailEvents.DocumentPending,
  DocumentEmailEvents.DocumentCompleted,
  DocumentEmailEvents.DocumentDeleted,
] as const;

type TAddSettingsFormSchema = z.infer<typeof ZAddSettingsFormSchema>;

type EnvelopeEditorSettingsDialogProps = {
  trigger?: React.ReactNode;
} & Omit<DialogProps, "children">;

export const EnvelopeEditorSettingsDialog = ({
  trigger,
  ...props
}: EnvelopeEditorSettingsDialogProps) => {
  const { envelope, updateEnvelopeAsync, editorConfig } = useCurrentEnvelopeEditor();

  const { settings } = editorConfig;

  const team = useCurrentTeam();

  const [open, setOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<EnvelopeEditorSettingsTabType>("general");
  const [saveError, setSaveError] = useState<string | null>(null);

  const { documentAuthOption } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
  });

  const createDefaultValues = () => {
    return {
      externalId: envelope.externalId || "",
      visibility: envelope.visibility || "",
      globalAccessAuth: documentAuthOption?.globalAccessAuth || [],
      globalActionAuth: documentAuthOption?.globalActionAuth || [],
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

  const envelopeHasBeenSent =
    envelope.type === EnvelopeType.DOCUMENT &&
    envelope.recipients.some(
      (recipient) =>
        recipient.role !== RecipientRole.CC && recipient.sendStatus === SendStatus.SENT,
    );

  const emailSettings = useWatch({
    control: form.control,
    name: "meta.emailSettings",
  });
  const distributionMethod = useWatch({
    control: form.control,
    name: "meta.distributionMethod",
  });
  const isEmailDistribution = distributionMethod === DocumentDistributionMethod.EMAIL;

  const canUpdateVisibility = canAccessTeamDocument(team.currentTeamRole, envelope.visibility);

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
      await updateEnvelopeAsync({
        data: {
          externalId: data.externalId || null,
          visibility: data.visibility,
          globalAccessAuth: parsedGlobalAccessAuth.success ? parsedGlobalAccessAuth.data : [],
          globalActionAuth: data.globalActionAuth ?? [],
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
      !envelopeHasBeenSent &&
      !envelope.documentMeta.timezone
    ) {
      form.setValue("meta.timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    }
  }, [
    envelopeHasBeenSent,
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
      setActiveTab("general");
      setSaveError(null);
    }

    setOpen(value);
  };

  const selectedTab = tabs.find((tab) => tab.id === activeTab);

  if (!selectedTab || !settings) {
    return null;
  }

  return (
    <Dialog {...props} open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger onClick={(e) => e.stopPropagation()} asChild={true}>
        {trigger ?? (
          <Button className={classes.trigger} variant="secondary">
            Settings
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className={classes.content}>
        {/* Sidebar. */}
        <div className={classes.sidebar}>
          <DialogHeader
            className={classes.sidebarHeader}
            data-testid="envelope-editor-settings-dialog-header"
          >
            <DialogTitle>Document Settings</DialogTitle>
          </DialogHeader>

          <nav className={classes.tabs}>
            {tabs.map((tab) => {
              if (tab.id === "notifications" && !settings.allowConfigureDistribution) {
                return null;
              }

              if (tab.id === "reminders" && !settings.allowConfigureReminders) {
                return null;
              }

              return (
                <Button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  variant="ghost"
                  data-active={activeTab === tab.id || undefined}
                  className={classes.tab}
                >
                  <tab.icon className={classes.tabIcon} size={20} />
                  {tab.title}
                </Button>
              );
            })}
          </nav>
        </div>

        {/* Content. */}
        <div className={classes.main}>
          <CardHeader className={classes.mainHeader}>
            <CardTitle>{selectedTab ? selectedTab.title : ""}</CardTitle>
            <CardDescription>{selectedTab ? selectedTab.description : ""}</CardDescription>
          </CardHeader>

          <Form {...form}>
            <form className={classes.form} onSubmit={form.handleSubmit(onFormSubmit)}>
              <fieldset
                className={classes.fields}
                disabled={form.formState.isSubmitting}
                key={activeTab}
              >
                {match({ activeTab, settings })
                  .with({ activeTab: "general" }, () => (
                    <>
                      {settings.allowConfigureSignatureTypes && (
                        <FormField
                          control={form.control}
                          name="meta.signatureTypes"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className={classes.label}>
                                Allowed Signature Types
                                <DocumentSignatureSettingsTooltip />
                              </FormLabel>

                              <FormControl>
                                <MultiSelectCombobox
                                  options={Object.values(DOCUMENT_SIGNATURE_TYPES).map(
                                    (option) => ({
                                      label: option.label,
                                      value: option.value,
                                    }),
                                  )}
                                  selectedValues={field.value}
                                  onChange={field.onChange}
                                  className={classes.fullWidth}
                                  emptySelectionPlaceholder="Select signature types"
                                />
                              </FormControl>

                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}

                      {settings.allowConfigureDocumentRejection && (
                        <FormField
                          control={form.control}
                          name="meta.allowDocumentRejection"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className={classes.label}>
                                Allow Document Rejection
                                <Tooltip>
                                  <TooltipTrigger>
                                    <InfoIcon className={classes.infoIcon} size={16} />
                                  </TooltipTrigger>

                                  <TooltipContent className={classes.tooltip}>
                                    Controls whether recipients can reject the document from the
                                    signing page.
                                  </TooltipContent>
                                </Tooltip>
                              </FormLabel>

                              <FormControl>
                                <Select
                                  value={field.value ? "true" : "false"}
                                  onValueChange={(value) => field.onChange(value === "true")}
                                >
                                  <SelectTrigger data-testid="allow-document-rejection-trigger">
                                    <SelectValue />
                                  </SelectTrigger>

                                  <SelectContent>
                                    <SelectItem value="true">Yes</SelectItem>

                                    <SelectItem value="false">No</SelectItem>
                                  </SelectContent>
                                </Select>
                              </FormControl>

                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}

                      {settings.allowConfigureDateFormat && (
                        <FormField
                          control={form.control}
                          name="meta.dateFormat"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Date Format</FormLabel>

                              <FormControl>
                                <Select
                                  value={field.value}
                                  onValueChange={field.onChange}
                                  disabled={envelopeHasBeenSent}
                                >
                                  <SelectTrigger>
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
                      )}

                      {settings.allowConfigureTimezone && (
                        <FormField
                          control={form.control}
                          name="meta.timezone"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Time Zone</FormLabel>

                              <FormControl>
                                <Combobox
                                  options={TIME_ZONES}
                                  value={field.value}
                                  onChange={(value) => value && field.onChange(value)}
                                  disabled={envelopeHasBeenSent}
                                />
                              </FormControl>

                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}

                      <FormField
                        control={form.control}
                        name="externalId"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={classes.label}>
                              External ID{" "}
                              <Tooltip>
                                <TooltipTrigger>
                                  <InfoIcon className={classes.infoIcon} size={16} />
                                </TooltipTrigger>

                                <TooltipContent className={classes.tooltip}>
                                  Add an external ID to the document. This can be used to identify
                                  the document in external systems.
                                </TooltipContent>
                              </Tooltip>
                            </FormLabel>

                            <FormControl>
                              <Input {...field} />
                            </FormControl>

                            <FormMessage />
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="meta.redirectUrl"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={classes.label}>
                              Redirect URL{" "}
                              <Tooltip>
                                <TooltipTrigger>
                                  <InfoIcon className={classes.infoIcon} size={16} />
                                </TooltipTrigger>

                                <TooltipContent className={classes.tooltip}>
                                  Add a URL to redirect the user to once the document is signed
                                </TooltipContent>
                              </Tooltip>
                            </FormLabel>

                            <FormControl>
                              <Input {...field} />
                            </FormControl>

                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      {settings.allowConfigureDistribution && (
                        <FormField
                          control={form.control}
                          name="meta.distributionMethod"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className={classes.label}>
                                Document Distribution Method
                                <Tooltip>
                                  <TooltipTrigger>
                                    <InfoIcon className={classes.infoIcon} size={16} />
                                  </TooltipTrigger>

                                  <TooltipContent className={classes.tooltipWide}>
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
                                        <strong>None</strong> - We will generate links which you can
                                        send to the recipients manually.
                                      </li>
                                    </ul>
                                    <strong>Note</strong> - If you use Links in combination with
                                    direct templates, you will need to manually send the links to
                                    the remaining recipients.
                                  </TooltipContent>
                                </Tooltip>
                              </FormLabel>

                              <FormControl>
                                <Select {...field} onValueChange={field.onChange}>
                                  <SelectTrigger>
                                    <SelectValue data-testid="documentDistributionMethodSelectValue" />
                                  </SelectTrigger>

                                  <SelectContent position="popper">
                                    {Object.values(DOCUMENT_DISTRIBUTION_METHODS).map(
                                      ({ value, description }) => (
                                        <SelectItem key={value} value={value}>
                                          {description}
                                        </SelectItem>
                                      ),
                                    )}
                                  </SelectContent>
                                </Select>
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      )}

                      {settings.allowConfigureExpirationPeriod && (
                        <FormField
                          control={form.control}
                          name="meta.envelopeExpirationPeriod"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className={classes.label}>
                                Expiration
                                <Tooltip>
                                  <TooltipTrigger>
                                    <InfoIcon className={classes.infoIcon} size={16} />
                                  </TooltipTrigger>

                                  <TooltipContent className={classes.tooltip}>
                                    How long recipients have to complete this document after it is
                                    sent. Uses the team default when set to inherit.
                                  </TooltipContent>
                                </Tooltip>
                              </FormLabel>

                              <FormControl>
                                <ExpirationPeriodPicker
                                  value={field.value}
                                  onChange={field.onChange}
                                  disabled={envelopeHasBeenSent}
                                />
                              </FormControl>

                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      )}
                    </>
                  ))
                  .with(
                    { activeTab: "reminders", settings: { allowConfigureReminders: true } },
                    () => (
                      <FormField
                        control={form.control}
                        name="meta.reminderSettings"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={classes.label}>
                              Signing Reminders
                              <Tooltip>
                                <TooltipTrigger>
                                  <InfoIcon className={classes.infoIcon} size={16} />
                                </TooltipTrigger>

                                <TooltipContent className={classes.tooltip}>
                                  Configure when and how often reminder emails are sent to
                                  recipients who have not yet completed signing. Uses the team
                                  default when set to inherit.
                                </TooltipContent>
                              </Tooltip>
                            </FormLabel>

                            <FormControl>
                              <ReminderSettingsPicker
                                value={field.value}
                                onChange={field.onChange}
                              />
                            </FormControl>

                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    ),
                  )
                  .with(
                    { activeTab: "notifications", settings: { allowConfigureDistribution: true } },
                    () => (
                      <>
                        {settings.allowConfigureEmailReplyTo && (
                          <FormField
                            control={form.control}
                            name="meta.emailReplyTo"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>
                                  Reply To Email{" "}
                                  <span className={classes.optional}>(Optional)</span>
                                </FormLabel>

                                <FormControl>
                                  <Input {...field} disabled={!isEmailDistribution} />
                                </FormControl>

                                <FormMessage />
                              </FormItem>
                            )}
                          />
                        )}

                        <FormField
                          control={form.control}
                          name="meta.subject"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>
                                Subject <span className={classes.optional}>(Optional)</span>
                              </FormLabel>

                              <FormControl>
                                <Input {...field} disabled={!isEmailDistribution} />
                              </FormControl>

                              <FormMessage />
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="meta.message"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className={classes.label}>
                                Message <span className={classes.optional}>(Optional)</span>
                                <Tooltip>
                                  <TooltipTrigger>
                                    <InfoIcon className={classes.infoIcon} size={16} />
                                  </TooltipTrigger>
                                  <TooltipContent className={classes.tooltipPadded}>
                                    <DocumentSendEmailMessageHelper />
                                  </TooltipContent>
                                </Tooltip>
                              </FormLabel>

                              <FormControl>
                                <Textarea
                                  className={classes.message}
                                  {...field}
                                  disabled={!isEmailDistribution}
                                />
                              </FormControl>

                              <FormMessage />
                            </FormItem>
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
                      {team.teamClaim.flags.cfr21 && (
                        <FormField
                          control={form.control}
                          name="globalActionAuth"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel className={classes.label}>
                                Recipient action authentication
                                <DocumentGlobalAuthActionTooltip />
                              </FormLabel>

                              <FormControl>
                                <DocumentGlobalAuthActionSelect
                                  value={field.value}
                                  disabled={field.disabled}
                                  onValueChange={field.onChange}
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />
                      )}

                      <FormField
                        control={form.control}
                        name="globalAccessAuth"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={classes.label}>
                              Document access
                              <DocumentGlobalAuthAccessTooltip />
                            </FormLabel>

                            <FormControl>
                              <DocumentGlobalAuthAccessSelect
                                value={field.value}
                                disabled={field.disabled}
                                onValueChange={field.onChange}
                              />
                            </FormControl>
                          </FormItem>
                        )}
                      />

                      <FormField
                        control={form.control}
                        name="visibility"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className={classes.label}>
                              Document visibility
                              <DocumentVisibilityTooltip />
                            </FormLabel>

                            <FormControl>
                              <DocumentVisibilitySelect
                                canUpdateVisibility={canUpdateVisibility}
                                currentTeamMemberRole={team.currentTeamRole}
                                {...field}
                                onValueChange={field.onChange}
                              />
                            </FormControl>

                            <FormDescription>
                              The document owner and assigned recipients will always have access.
                            </FormDescription>
                          </FormItem>
                        )}
                      />
                    </>
                  ))
                  .otherwise(() => null)}
              </fieldset>

              <div className={classes.footer}>
                {saveError && (
                  <div className={classes.footerNote}>
                    <ControlNote>{saveError}</ControlNote>
                  </div>
                )}

                <DialogClose asChild>
                  <Button variant="secondary" disabled={form.formState.isSubmitting}>
                    Cancel
                  </Button>
                </DialogClose>

                <Button type="submit" loading={form.formState.isSubmitting}>
                  Update
                </Button>
              </div>
            </form>
          </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
};
