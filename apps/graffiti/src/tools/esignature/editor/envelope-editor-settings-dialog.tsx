import {
  DATE_FORMATS,
  DEFAULT_DOCUMENT_DATE_FORMAT,
  toValidDateFormat,
} from "@graffiti/shared/constants/date-formats.ts";
import { DOCUMENT_DISTRIBUTION_METHODS } from "@graffiti/shared/constants/document.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE, TIME_ZONES } from "@graffiti/shared/constants/time-zones.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { DocumentDistributionMethod } from "@graffiti/shared/records/enums.ts";
import { ZDocumentAccessAuthTypesSchema } from "@graffiti/shared/types/document-auth.ts";
import {
  ZDocumentMetaDateFormatSchema,
  ZDocumentMetaTimezoneSchema,
} from "@graffiti/shared/types/document-meta.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Fieldset, Input, Select, Text, Textarea, Title } from "@mantine/core";
import { EnvelopeIcon, GearIcon, InfoIcon, ShieldIcon } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { match } from "ts-pattern";
import { z } from "zod";

import { DialogTrigger } from "~/client/ui/dialog-trigger";

import {
  DocumentGlobalAuthAccessSelect,
  DocumentGlobalAuthAccessTooltip,
} from "./document-global-auth-access-select";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { zodFormResolver } from "./zod-form-resolver";

import classes from "./envelope-editor-settings-dialog.module.css";

const ZAddSettingsFormSchema = z.object({
  globalAccessAuth: z
    .array(z.union([ZDocumentAccessAuthTypesSchema, z.literal("-1")]))
    .transform((val) => (val.length === 1 && val[0] === "-1" ? [] : val))
    .optional()
    .default([]),
  meta: z.object({
    message: z.string(),
    timezone: ZDocumentMetaTimezoneSchema.default(DEFAULT_DOCUMENT_TIME_ZONE),
    dateFormat: ZDocumentMetaDateFormatSchema.default(DEFAULT_DOCUMENT_DATE_FORMAT),
    distributionMethod: z
      .nativeEnum(DocumentDistributionMethod)
      .optional()
      .default(DocumentDistributionMethod.EMAIL),
  }),
});

type EnvelopeEditorSettingsTabType = "general" | "message" | "security";

const tabs = [
  {
    id: "general",
    title: "General",
    icon: GearIcon,
    description: "Configure document settings and options before sending.",
  },
  {
    id: "message",
    title: "Message",
    icon: EnvelopeIcon,
    description: "Add a message to the email that asks recipients to sign.",
  },
  {
    id: "security",
    title: "Security",
    icon: ShieldIcon,
    description: "Configure security settings for the document.",
  },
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
      globalAccessAuth: documentAuthOption?.globalAccessAuth || [],
      meta: {
        message: envelope.documentMeta.message ?? "",
        timezone: envelope.documentMeta.timezone ?? DEFAULT_DOCUMENT_TIME_ZONE,
        dateFormat: toValidDateFormat(envelope.documentMeta.dateFormat),
        distributionMethod:
          envelope.documentMeta.distributionMethod || DocumentDistributionMethod.EMAIL,
      },
    };
  };

  const form = useForm<TAddSettingsFormSchema>({
    resolver: zodFormResolver<TAddSettingsFormSchema>(ZAddSettingsFormSchema),
    defaultValues: createDefaultValues(),
  });

  const visibleTabs = tabs.filter(
    (tab) => tab.id !== "message" || settings?.allowConfigureDistribution,
  );

  const distributionMethod = useWatch({
    control: form.control,
    name: "meta.distributionMethod",
  });
  const isEmailDistribution = distributionMethod === DocumentDistributionMethod.EMAIL;

  const onFormSubmit = async (data: TAddSettingsFormSchema) => {
    const { timezone, dateFormat, distributionMethod, message } = data.meta;

    const parsedGlobalAccessAuth = z
      .array(ZDocumentAccessAuthTypesSchema)
      .safeParse(data.globalAccessAuth);

    setSaveError(null);

    try {
      await updateEnvelopeAsync({
        data: {
          globalAccessAuth: parsedGlobalAccessAuth.success ? parsedGlobalAccessAuth.data : [],
        },
        meta: {
          timezone,
          dateFormat,
          message,
          distributionMethod,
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
    if (!form.formState.touchedFields.meta?.timezone && !envelope.documentMeta.timezone) {
      form.setValue("meta.timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
    }
  }, [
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
                    </>
                  ))
                  .with(
                    { activeTab: "message", settings: { allowConfigureDistribution: true } },
                    () => (
                      <>
                        <Controller
                          control={form.control}
                          name="meta.message"
                          render={({ field, fieldState }) => (
                            <Textarea
                              label={
                                <>
                                  Message <span className={classes.optional}>(Optional)</span>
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

                        {!isEmailDistribution && (
                          <Notice tone="warning">
                            Email distribution needs to be enabled in the general settings tab to
                            send a message.
                          </Notice>
                        )}
                      </>
                    ),
                  )
                  .with({ activeTab: "security" }, () => (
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
                  ))
                  .otherwise(() => null)}
              </Fieldset>
            </div>
          </div>
        </FormSection>
      </Dialog>
    </>
  );
};
