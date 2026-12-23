import { AppError } from "@graffiti/shared/errors/app-error.ts";
import {
  DocumentDistributionMethod,
  DocumentStatus,
  EnvelopeType,
  RecipientRole,
} from "@graffiti/shared/records/enums.ts";
import { getContentsMissingImages } from "@graffiti/shared/utils/envelope-content.ts";
import { hasOverlappingFields } from "@graffiti/shared/utils/fields-overlap.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { parseOneOf } from "@graffiti/shared/utils/one-of.ts";
import { getRecipientsWithMissingFields } from "@graffiti/shared/utils/recipients.ts";
import { zEmail } from "@graffiti/shared/utils/zod.ts";
import { Dialog } from "@graffiti/ui/Dialog";
import { FormSection } from "@graffiti/ui/FormSection";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { SkeletonBlock, SkeletonLine } from "@graffiti/ui/loading/Skeletons";
import { Notice } from "@graffiti/ui/Notice";
import { Button, Fieldset, Stack, Tabs, Text, TextInput, Textarea } from "@mantine/core";
import { InfoIcon, PaperPlaneTiltIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { AnimatePresence, motion } from "framer-motion";
import { useMemo, useState } from "react";
import { useFateClient } from "react-fate";
import { Controller, useForm, useWatch } from "react-hook-form";
import { match } from "ts-pattern";
import * as z from "zod";

import { unwrapMutation } from "~/client/fate/unwrap-mutation";
import { useCurrentTeam } from "~/client/team/team-provider";
import { DialogTrigger } from "~/client/ui/dialog-trigger";
import { toHref } from "~/client/url/href";
import { formatDocumentPath } from "~/tools/esignature/paths";

import { getDistributeErrorMessage } from "../documents/error-messages";
import { EnvelopeIdView } from "../documents/views";
import { DocumentSendEmailMessageHelper } from "./document-send-email-message-helper";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { zodFormResolver } from "./zod-form-resolver";

import classes from "../../../client/ui/dialogs.module.css";
import styles from "./envelope-distribute-dialog.module.css";

export type EnvelopeDistributeDialogProps = {
  onDistribute?: () => Promise<void>;
  trigger?: React.ReactNode;
};

const ZEnvelopeDistributeFormSchema = z.object({
  meta: z.object({
    emailReplyTo: z.preprocess((val) => (val === "" ? undefined : val), zEmail().optional()),
    subject: z.string(),
    message: z.string(),
    distributionMethod: z
      .nativeEnum(DocumentDistributionMethod)
      .optional()
      .default(DocumentDistributionMethod.EMAIL),
  }),
});

export type TEnvelopeDistributeFormSchema = z.infer<typeof ZEnvelopeDistributeFormSchema>;

export const EnvelopeDistributeDialog = ({
  trigger,
  onDistribute,
}: EnvelopeDistributeDialogProps) => {
  const { envelope, syncEnvelope, isAutosaving, autosaveError } = useCurrentEnvelopeEditor();

  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const fate = useFateClient();
  const team = useCurrentTeam();

  const form = useForm<TEnvelopeDistributeFormSchema>({
    defaultValues: {
      meta: {
        emailReplyTo: envelope.documentMeta?.emailReplyTo || undefined,
        subject: envelope.documentMeta?.subject ?? "",
        message: envelope.documentMeta?.message ?? "",
        distributionMethod:
          envelope.documentMeta?.distributionMethod || DocumentDistributionMethod.EMAIL,
      },
    },
    resolver: zodFormResolver<TEnvelopeDistributeFormSchema>(ZEnvelopeDistributeFormSchema),
  });

  const {
    handleSubmit,
    setValue,
    formState: { isSubmitting },
  } = form;

  const distributionMethod = useWatch({
    control: form.control,
    name: "meta.distributionMethod",
  });

  const recipientsWithIndex = useMemo(
    () =>
      envelope.recipients.map((recipient, index) => ({
        ...recipient,
        index,
      })),
    [envelope.recipients],
  );

  const recipientsMissingSignatureFields = useMemo(
    () => getRecipientsWithMissingFields(recipientsWithIndex, envelope.fields),
    [recipientsWithIndex, envelope.fields],
  );

  const recipientsMissingRequiredEmail = useMemo(
    () => recipientsWithIndex.filter(({ role, email }) => role !== RecipientRole.CC && !email),
    [recipientsWithIndex],
  );

  /**
   * Whether any fields significantly overlap each other. This is surfaced as a
   * non-blocking warning since overlapping fields still allow sending, but can
   * complicate the signing process or cause fields to behave unexpectedly.
   */
  const hasOverlappingEnvelopeFields = useMemo(
    () =>
      hasOverlappingFields(
        envelope.fields.map((field) => ({
          id: field.id,
          envelopeItemId: field.envelopeItemId,
          page: field.page,
          positionX: Number(field.positionX),
          positionY: Number(field.positionY),
          width: Number(field.width),
          height: Number(field.height),
        })),
      ),
    [envelope.fields],
  );

  const contentsMissingImages = useMemo(
    () => getContentsMissingImages(envelope.contents),
    [envelope.contents],
  );

  const invalidEnvelopeCode = useMemo(() => {
    if (recipientsMissingSignatureFields.length > 0) {
      return "MISSING_SIGNATURES";
    }

    if (envelope.recipients.length === 0) {
      return "MISSING_RECIPIENTS";
    }

    if (recipientsMissingRequiredEmail.length > 0) {
      return "MISSING_REQUIRED_EMAIL";
    }

    if (contentsMissingImages.length > 0) {
      return "MISSING_CONTENT_IMAGES";
    }

    return null;
  }, [
    envelope.recipients,
    recipientsMissingRequiredEmail,
    recipientsMissingSignatureFields,
    contentsMissingImages,
  ]);

  const onFormSubmit = async ({ meta }: TEnvelopeDistributeFormSchema) => {
    try {
      await unwrapMutation(
        fate.mutations.envelope.distribute({
          input: {
            teamId: team.id,
            envelopeId: envelope.id,
            meta,
          },
          view: EnvelopeIdView,
        }),
      );

      await onDistribute?.();

      let redirectPath = formatDocumentPath(envelope.id);

      if (meta.distributionMethod === DocumentDistributionMethod.NONE) {
        redirectPath += "?action=copy-links";
      }

      await router.visit(toHref(redirectPath));

      setIsOpen(false);
    } catch (error_) {
      const error = AppError.parseError(error_);

      form.setError("root", {
        message: getDistributeErrorMessage(error.code).description,
      });
    }
  };

  const onOpenChange = (open: boolean) => {
    if (!open) {
      form.clearErrors("root");
    }

    if (open && envelope.documentMeta) {
      setValue("meta.distributionMethod", envelope.documentMeta.distributionMethod);
    }

    // Resync the whole envelope if the envelope is mid saving.
    if (open && (isAutosaving || autosaveError)) {
      void handleSync();
    }

    setIsOpen(open);
  };

  const handleSync = async () => {
    if (isSyncing) {
      return;
    }

    setIsSyncing(true);

    try {
      await syncEnvelope();
    } catch (error) {
      logger.error(error);
    }

    setIsSyncing(false);
  };

  if (envelope.status !== DocumentStatus.DRAFT || envelope.type !== EnvelopeType.DOCUMENT) {
    return null;
  }

  const canSend = !invalidEnvelopeCode || isSyncing;

  return (
    <>
      <DialogTrigger onOpen={() => onOpenChange(true)}>{trigger}</DialogTrigger>
      <Dialog
        opened={isOpen}
        onClose={() => !isSubmitting && onOpenChange(false)}
        icon={PaperPlaneTiltIcon}
        title="Send Document"
        description="Recipients will be able to sign the document once sent"
        onSubmit={canSend ? handleSubmit(onFormSubmit) : undefined}
        error={canSend && form.formState.errors.root?.message}
        footer={
          canSend ? (
            <>
              <Button
                type="button"
                variant="default"
                disabled={isSubmitting}
                onClick={() => onOpenChange(false)}
              >
                Cancel
              </Button>

              <Button loading={isSubmitting} disabled={isSyncing} type="submit">
                {distributionMethod === DocumentDistributionMethod.EMAIL ? (
                  <>Send</>
                ) : (
                  <>Generate Links</>
                )}
              </Button>
            </>
          ) : (
            <Button type="button" variant="default" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          )
        }
      >
        <FormSection>
          {canSend ? (
            <Fieldset variant="unstyled" disabled={isSubmitting}>
              <Stack gap="md">
                {hasOverlappingEnvelopeFields && (
                  <Notice tone="warning" title="Overlapping fields detected">
                    Some fields are placed on top of each other. This may complicate the signing
                    process or cause fields to not work as expected.
                  </Notice>
                )}

                <Tabs
                  value={distributionMethod}
                  onChange={(value) =>
                    value &&
                    setValue(
                      "meta.distributionMethod",
                      parseOneOf(Object.values(DocumentDistributionMethod), value),
                    )
                  }
                >
                  <Tabs.List grow>
                    <Tabs.Tab value={DocumentDistributionMethod.EMAIL}>Email</Tabs.Tab>
                    <Tabs.Tab value={DocumentDistributionMethod.NONE}>None</Tabs.Tab>
                  </Tabs.List>
                </Tabs>

                <div className={styles.panel}>
                  <AnimatePresence initial={false} mode="wait">
                    {isSyncing ? (
                      <motion.div
                        key="Flushing"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.3 } }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      >
                        <EmailFormSkeleton />
                      </motion.div>
                    ) : distributionMethod === DocumentDistributionMethod.EMAIL ? (
                      <motion.div
                        key="Emails"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.3 } }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                      >
                        <Stack gap="md">
                          <Controller
                            control={form.control}
                            name="meta.emailReplyTo"
                            render={({ field, fieldState }) => (
                              <TextInput
                                label={
                                  <>
                                    Reply To Email <span className={classes.muted}>(Optional)</span>
                                  </>
                                }
                                error={fieldState.error?.message}
                                {...field}
                                maxLength={254}
                              />
                            )}
                          />

                          <Controller
                            control={form.control}
                            name="meta.subject"
                            render={({ field, fieldState }) => (
                              <TextInput
                                label={
                                  <>
                                    Subject <span className={classes.muted}>(Optional)</span>
                                  </>
                                }
                                error={fieldState.error?.message}
                                {...field}
                                maxLength={255}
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
                                    Message <span className={classes.muted}>(Optional)</span>
                                    <HelpTip
                                      label="About message variables"
                                      icon={InfoIcon}
                                      size={16}
                                    >
                                      <div className={styles.helper}>
                                        <DocumentSendEmailMessageHelper />
                                      </div>
                                    </HelpTip>
                                  </>
                                }
                                labelProps={{ className: styles.label }}
                                error={fieldState.error?.message}
                                classNames={{ input: styles.message }}
                                {...field}
                                maxLength={5000}
                              />
                            )}
                          />
                        </Stack>
                      </motion.div>
                    ) : distributionMethod === DocumentDistributionMethod.NONE ? (
                      <motion.div
                        key="Links"
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0, transition: { duration: 0.3 } }}
                        exit={{ opacity: 0, transition: { duration: 0.15 } }}
                        className={styles.links}
                      >
                        <Text component="div" size="sm" c="dimmed" ta="center" py={96}>
                          <Text size="sm">We won't send anything to notify recipients.</Text>

                          <Text size="sm" mt="xs">
                            We will generate signing links for you, which you can send to the
                            recipients through your method of choice.
                          </Text>
                        </Text>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              </Stack>
            </Fieldset>
          ) : (
            <Notice tone="warning">
              {match(invalidEnvelopeCode)
                .with("MISSING_RECIPIENTS", () => (
                  <>You need at least one recipient to send a document</>
                ))
                .with("MISSING_SIGNATURES", () => (
                  <>
                    <p>The following signers are missing signature fields:</p>
                    <ul className={styles.list}>
                      {recipientsMissingSignatureFields.map((recipient) => (
                        <li key={recipient.id}>
                          {recipient.email || recipient.name || `Recipient ${recipient.index + 1}`}
                        </li>
                      ))}
                    </ul>
                  </>
                ))
                .with("MISSING_REQUIRED_EMAIL", () => (
                  <>
                    <p>The following recipients require an email address:</p>
                    <ul className={styles.list}>
                      {recipientsMissingRequiredEmail.map((recipient) => (
                        <li key={recipient.id}>
                          {recipient.email || recipient.name || `Recipient ${recipient.index + 1}`}
                        </li>
                      ))}
                    </ul>
                  </>
                ))
                .with("MISSING_CONTENT_IMAGES", () => (
                  <>
                    {contentsMissingImages.length === 1
                      ? "An image content has no image. Upload an image for it, or remove it."
                      : `${contentsMissingImages.length} image contents have no image. Upload an image for each, or remove them.`}
                  </>
                ))
                .exhaustive()}
            </Notice>
          )}
        </FormSection>
      </Dialog>
    </>
  );
};

const EmailFormSkeleton = () => (
  <Stack gap="md" mt="sm" aria-busy>
    {[36, 36, 72].map((height, index) => (
      <Stack key={index} gap="xs">
        <SkeletonLine width={120} />
        <SkeletonBlock height={height} />
      </Stack>
    ))}
  </Stack>
);
