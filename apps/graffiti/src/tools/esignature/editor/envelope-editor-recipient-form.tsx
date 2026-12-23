import {
  ZEditorRecipientsFormSchema,
  updateEditorSigners,
} from "@graffiti/client/hooks/use-editor-recipients.ts";
import type { TDetectedRecipientSchema } from "@graffiti/shared/ai/detect-recipients/schema.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { DocumentSigningOrder, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { normalizeGroupedSigningOrders } from "@graffiti/shared/utils/recipient-groups.ts";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { Button, Checkbox, Group, Input, Paper, Text, Title, Tooltip } from "@mantine/core";
import { PlusIcon, SparkleIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Controller, FormProvider, useFieldArray, useFormState, useWatch } from "react-hook-form";

import { useOptionalSession } from "~/client/auth/session";
import { useCurrentTeam } from "~/client/team/team-provider";

import { useSearchParams } from "../../../client/url/use-search-params";
import { AiFeaturesEnableDialog } from "../ai/ai-features-enable-dialog";
import { AiRecipientDetectionDialog } from "../ai/ai-recipient-detection-dialog";
import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { RecipientStepList } from "./recipient-step-list";
import { SigningOrderConfirmation } from "./signing-order-confirmation";

import classes from "./envelope-editor-recipient-form.module.css";

export const EnvelopeEditorRecipientForm = () => {
  const { envelope, setRecipientsDebounced, updateEnvelope, editorRecipients, editorConfig } =
    useCurrentEnvelopeEditor();

  const team = useCurrentTeam();

  const { sessionData } = useOptionalSession();

  const user = sessionData?.user;

  const [searchParams, setSearchParams] = useSearchParams();
  const [isAiEnableDialogOpen, setIsAiEnableDialogOpen] = useState(false);

  // AI recipient detection dialog state
  const [isAiDialogOpen, setIsAiDialogOpen] = useState(() => searchParams.get("ai") === "true");
  const router = useRouter();

  const onAiDialogOpenChange = (open: boolean) => {
    if (open && !team.preferences.aiFeaturesEnabled) {
      setIsAiEnableDialogOpen(true);
      setIsAiDialogOpen(false);
      return;
    }

    setIsAiDialogOpen(open);

    if (!open && searchParams.get("ai") === "true") {
      void setSearchParams(
        (prev) => {
          const newParams = new URLSearchParams(prev);

          newParams.delete("ai");

          return newParams;
        },
        { replace: true },
      );
    }
  };

  const onDetectRecipientsClick = () => {
    if (!team.preferences.aiFeaturesEnabled) {
      setIsAiEnableDialogOpen(true);
      return;
    }

    setIsAiDialogOpen(true);
  };

  const onAiFeaturesEnabled = () => {
    void router.refresh().then(() => {
      setIsAiEnableDialogOpen(false);
      setIsAiDialogOpen(true);
    });
  };

  const isFirstRender = useRef(true);
  const { recipients } = envelope;

  const { form } = editorRecipients;

  const [showSigningOrderConfirmation, setShowSigningOrderConfirmation] = useState(false);

  const { setValue, control } = form;
  const { errors, isSubmitting } = useFormState({
    control,
  });

  // Dirty hack to handle errors when .root is populated for an array type
  const signersErrorMessage =
    "signers__root" in errors ? getErrorMessage(errors["signers__root"]) : null;

  const formValues = useWatch({
    control,
  });

  const watchedSigners = useWatch({
    control,
    name: "signers",
  });
  const signingOrder = useWatch({
    control,
    name: "signingOrder",
  });
  const isSigningOrderSequential = signingOrder === DocumentSigningOrder.SEQUENTIAL;

  const hasAssistantRole = useMemo(() => {
    return watchedSigners.some((signer) => signer.role === RecipientRole.ASSISTANT);
  }, [watchedSigners]);

  // Keep a mounted field array for `signers` so react-hook-form reconciles
  // whole-array `setValue` calls atomically. Without it, reordering the array
  // leaves stale partial entries in watched values (missing email/name/role),
  // which breaks validation and the autosave sync.
  useFieldArray({
    control,
    name: "signers",
  });

  const emptySignerIndex = watchedSigners.findIndex(
    (signer) =>
      !signer.name &&
      !signer.email &&
      envelope.fields.filter((field) => field.recipientId === signer.id).length === 0,
  );

  const currentEditorEmail = user?.email;

  const currentEditorName = user?.name;

  // Note: Watched signer entries can be transiently partial while react-hook-form
  // re-registers reordered array fields, so guard optional access here.
  const isUserAlreadyARecipient = watchedSigners.some(
    (signer) =>
      Boolean(currentEditorEmail) &&
      signer.email?.toLowerCase() === currentEditorEmail?.toLowerCase(),
  );

  const appendNormalizedSigner = (signer: (typeof watchedSigners)[number], shouldFocus = false) => {
    const updatedSigners = normalizeGroupedSigningOrders([...form.getValues("signers"), signer]);

    updateEditorSigners(form, updatedSigners);

    if (shouldFocus) {
      const signerIndex = updatedSigners.findIndex(
        (updatedSigner) => updatedSigner.formId === signer.formId,
      );

      if (signerIndex !== -1) {
        requestAnimationFrame(() => form.setFocus(`signers.${signerIndex}.email`));
      }
    }
  };

  const onAddSigner = () => {
    appendNormalizedSigner({
      formId: nanoid(12),
      name: "",
      email: "",
      role: RecipientRole.SIGNER,
      signingOrder: undefined,
    });
  };

  const onAiDetectionComplete = (detectedRecipients: Array<TDetectedRecipientSchema>) => {
    const currentSigners = form.getValues("signers");

    // If the only signer is the default empty signer lets just replace it with the detected recipients
    if (currentSigners.length === 1 && !currentSigners[0].name && !currentSigners[0].email) {
      updateEditorSigners(
        form,
        detectedRecipients.map((recipient, index) => ({
          formId: nanoid(12),
          name: recipient.name,
          email: recipient.email,
          role: recipient.role,
          signingOrder: index + 1,
        })),
      );

      return;
    }

    for (const recipient of detectedRecipients) {
      const emailExists = currentSigners.some(
        (s) => s.email.toLowerCase() === recipient.email.toLowerCase(),
      );

      const nameExists = currentSigners.some(
        (s) => s.name.toLowerCase() === recipient.name.toLowerCase(),
      );

      if ((emailExists && recipient.email) || (nameExists && recipient.name)) {
        continue;
      }

      currentSigners.push({
        formId: nanoid(12),
        name: recipient.name,
        email: recipient.email,
        role: recipient.role,
        signingOrder: undefined,
      });
    }

    updateEditorSigners(form, normalizeGroupedSigningOrders(currentSigners));
  };

  const onAddSelfSigner = () => {
    if (emptySignerIndex !== -1) {
      setValue(`signers.${emptySignerIndex}.name`, currentEditorName ?? "", {
        shouldValidate: true,
        shouldDirty: true,
      });
      setValue(`signers.${emptySignerIndex}.email`, currentEditorEmail ?? "", {
        shouldValidate: true,
        shouldDirty: true,
      });

      form.setFocus(`signers.${emptySignerIndex}.email`);
    } else {
      appendNormalizedSigner(
        {
          formId: nanoid(12),
          name: currentEditorName ?? "",
          email: currentEditorEmail ?? "",
          role: RecipientRole.SIGNER,
          signingOrder: undefined,
        },
        true,
      );

      void form.trigger("signers");
    }
  };

  const handleSigningOrderDisable = useCallback(() => {
    setShowSigningOrderConfirmation(false);

    const currentSigners = form.getValues("signers");
    const updatedSigners = normalizeGroupedSigningOrders(
      currentSigners.map((signer) => ({
        ...signer,
        role: signer.role === RecipientRole.ASSISTANT ? RecipientRole.SIGNER : signer.role,
      })),
    );

    updateEditorSigners(form, updatedSigners);

    form.setValue("signingOrder", DocumentSigningOrder.PARALLEL, {
      shouldValidate: true,
      shouldDirty: true,
    });
    form.setValue("allowDictateNextSigner", false, {
      shouldValidate: true,
      shouldDirty: true,
    });

    void form.trigger();
  }, [form]);

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    const validatedFormValues = ZEditorRecipientsFormSchema.safeParse(formValues);

    if (!validatedFormValues.success) {
      return;
    }

    const { data } = validatedFormValues;

    const envelopeRecipients = data.signers;

    const hasSigningOrderChanged = envelope.documentMeta.signingOrder !== data.signingOrder;
    const hasAllowDictateNextSignerChanged =
      envelope.documentMeta.allowDictateNextSigner !== data.allowDictateNextSigner;

    const hasSignersChanged =
      envelopeRecipients.length !== recipients.length ||
      envelopeRecipients.some((signer) => {
        const recipient = recipients.find((recipient) => recipient.id === signer.id);

        if (!recipient) {
          return true;
        }

        return (
          signer.email !== recipient.email ||
          signer.name !== recipient.name ||
          signer.role !== recipient.role ||
          (signer.signingOrder ?? null) !== (recipient.signingOrder ?? null)
        );
      });

    if (hasSignersChanged) {
      setRecipientsDebounced(envelopeRecipients);
    }

    if (hasSigningOrderChanged || hasAllowDictateNextSignerChanged) {
      updateEnvelope({
        meta: {
          signingOrder: validatedFormValues.data.signingOrder,
          allowDictateNextSigner: validatedFormValues.data.allowDictateNextSigner,
        },
      });
    }
  }, [formValues]);

  return (
    <Paper withBorder radius="lg" className={classes.card}>
      <div className={classes.header}>
        <div>
          <Title order={3} size="h4">
            Recipients
          </Title>
          <Text size="sm" c="dimmed" mt={6}>
            Add recipients to your document
          </Text>
        </div>

        <div className={classes.actions}>
          {editorConfig.recipients?.allowAIDetection && (
            <Tooltip
              label={
                <>
                  {team.preferences.aiFeaturesEnabled ? (
                    <>Detect recipients with AI</>
                  ) : (
                    <>Enable AI detection</>
                  )}
                </>
              }
            >
              <Button
                variant="default"
                type="button"
                size="xs"
                disabled={isSubmitting}
                onClick={onDetectRecipientsClick}
              >
                <SparkleIcon size={16} />
              </Button>
            </Tooltip>
          )}

          <Button
            variant="default"
            size="xs"
            disabled={isSubmitting || isUserAlreadyARecipient}
            onClick={() => onAddSelfSigner()}
          >
            Add Myself
          </Button>

          <Button
            variant="default"
            type="button"
            className={classes.grow}
            size="xs"
            disabled={isSubmitting}
            onClick={() => onAddSigner()}
          >
            <PlusIcon className={classes.addIcon} size={20} />
            Add Signer
          </Button>
        </div>
      </div>

      <FormProvider {...form}>
        <div className={classes.options}>
          {editorConfig.recipients?.allowConfigureSigningOrder && (
            <Controller
              control={form.control}
              name="signingOrder"
              render={({ field }) => (
                <Group gap={4}>
                  <Checkbox
                    {...field}
                    id="signingOrder"
                    label="Enable signing order"
                    checked={field.value === DocumentSigningOrder.SEQUENTIAL}
                    onChange={(event) => {
                      const { checked } = event.currentTarget;

                      if (!checked && hasAssistantRole) {
                        setShowSigningOrderConfirmation(true);
                        return;
                      }

                      field.onChange(
                        checked ? DocumentSigningOrder.SEQUENTIAL : DocumentSigningOrder.PARALLEL,
                      );

                      // If sequential signing is turned off, disable dictate next signer
                      if (!checked) {
                        form.setValue("allowDictateNextSigner", false, {
                          shouldValidate: true,
                          shouldDirty: true,
                        });
                      }
                    }}
                    disabled={isSubmitting}
                  />

                  <HelpTip label="About signing order">
                    Add 2 or more signers to enable signing order.
                  </HelpTip>
                </Group>
              )}
            />
          )}

          {isSigningOrderSequential && (
            <Controller
              control={form.control}
              name="allowDictateNextSigner"
              render={({ field: { value, ...field } }) => (
                <Group gap={4}>
                  <Checkbox
                    {...field}
                    id="allowDictateNextSigner"
                    label="Allow signers to dictate next signer"
                    checked={value}
                    onChange={(event) => field.onChange(event.currentTarget.checked)}
                    disabled={isSubmitting || !isSigningOrderSequential}
                  />

                  <HelpTip label="About choosing the next signer">
                    When enabled, signers can choose who should sign next in the sequence instead of
                    following the predefined order.
                  </HelpTip>
                </Group>
              )}
            />
          )}
        </div>

        <RecipientStepList />

        {signersErrorMessage && (
          <Input.Error className={classes.error}>{signersErrorMessage}</Input.Error>
        )}
      </FormProvider>

      <SigningOrderConfirmation
        open={showSigningOrderConfirmation}
        onOpenChange={setShowSigningOrderConfirmation}
        onConfirm={handleSigningOrderDisable}
      />

      {editorConfig.recipients?.allowAIDetection && (
        <AiRecipientDetectionDialog
          open={isAiDialogOpen}
          onOpenChange={onAiDialogOpenChange}
          onComplete={onAiDetectionComplete}
          envelopeId={envelope.id}
          envelopeItems={envelope.envelopeItems}
          teamId={envelope.teamId}
        />
      )}

      <AiFeaturesEnableDialog
        open={isAiEnableDialogOpen}
        onOpenChange={setIsAiEnableDialogOpen}
        onEnabled={onAiFeaturesEnabled}
      />
    </Paper>
  );
};

const getErrorMessage = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "message" in error &&
  typeof error.message === "string"
    ? error.message
    : null;
