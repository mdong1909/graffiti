import { DocumentSigningOrder, RecipientRole, SendStatus } from "@graffiti/db/enums";
import {
  updateEditorSigners,
  ZEditorRecipientsFormSchema,
} from "@graffiti/lib/client-only/hooks/use-editor-recipients";
import { useCurrentEnvelopeEditor } from "@graffiti/lib/client-only/providers/envelope-editor-provider";
import { useOptionalSession } from "@graffiti/lib/client-only/providers/session";
import type { TDetectedRecipientSchema } from "@graffiti/lib/server-only/ai/envelope/detect-recipients/schema";
import { ZRecipientAuthOptionsSchema } from "@graffiti/lib/types/document-auth";
import { nanoid } from "@graffiti/lib/universal/id";
import { normalizeGroupedSigningOrders } from "@graffiti/lib/utils/recipient-groups";
import { canEditorRecipientBeModified } from "@graffiti/lib/utils/recipients";
import { Button } from "@graffiti/ui/primitives/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@graffiti/ui/primitives/card";
import { Checkbox } from "@graffiti/ui/primitives/checkbox";
import { SigningOrderConfirmation } from "@graffiti/ui/primitives/document-flow/signing-order-confirmation";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
} from "@graffiti/ui/primitives/form/form";
import { FormErrorMessage } from "@graffiti/ui/primitives/form/form-error-message";
import { Notice } from "@graffiti/ui/primitives/notice";
import { Tooltip, TooltipContent, TooltipTrigger } from "@graffiti/ui/primitives/tooltip";
import { PlusIcon, QuestionIcon, SparkleIcon } from "@phosphor-icons/react";
import { useRouter } from "@void/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFieldArray, useFormState, useWatch } from "react-hook-form";
import { isDeepEqual } from "remeda";

import { AiFeaturesEnableDialog } from "~/components/dialogs/ai-features-enable-dialog";
import { AiRecipientDetectionDialog } from "~/components/dialogs/ai-recipient-detection-dialog";
import { useCurrentTeam } from "~/providers/team";

import { useSearchParams } from "../../../../src/client/use-search-params";
import { RecipientStepList } from "./recipient-step-list";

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

  const recipientHasAuthSettings = useMemo(() => {
    const recipientHasAuthOptions = recipients.find((recipient) => {
      const recipientAuthOptions = ZRecipientAuthOptionsSchema.parse(recipient.authOptions);

      return (
        recipientAuthOptions.accessAuth.length > 0 || recipientAuthOptions.actionAuth.length > 0
      );
    });

    const formHasActionAuth = form
      .getValues("signers")
      .find((signer) => signer.actionAuth.length > 0);

    return recipientHasAuthOptions !== undefined || formHasActionAuth !== undefined;
  }, [recipients, form]);

  const [showAdvancedSettings, setShowAdvancedSettings] = useState(recipientHasAuthSettings);
  const [showSigningOrderConfirmation, setShowSigningOrderConfirmation] = useState(false);

  const { setValue, control } = form;
  const { errors, isSubmitting } = useFormState({
    control,
  });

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

  const normalizeSigningOrders = (signers: typeof watchedSigners) => {
    return normalizeGroupedSigningOrders(signers, (signer) => canRecipientBeModified(signer.id));
  };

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

  const hasDocumentBeenSent = recipients.some(
    (recipient) => recipient.role !== RecipientRole.CC && recipient.sendStatus === SendStatus.SENT,
  );

  const canRecipientBeModified = (recipientId?: number) =>
    canEditorRecipientBeModified(envelope, recipientId);

  const appendNormalizedSigner = (signer: (typeof watchedSigners)[number], shouldFocus = false) => {
    const updatedSigners = normalizeSigningOrders([...form.getValues("signers"), signer]);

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
      actionAuth: [],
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
          actionAuth: [],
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
        actionAuth: [],
        signingOrder: undefined,
      });
    }

    updateEditorSigners(form, normalizeSigningOrders(currentSigners));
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
          actionAuth: [],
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
    const updatedSigners = normalizeSigningOrders(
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

    // Locked recipients hold persisted values the server refuses to rewrite.
    // Restore their PERSISTED order so form normalization drift never submits
    // a "changed" locked recipient the server rejects.
    const envelopeRecipients = data.signers.map((recipient) => {
      if (!canRecipientBeModified(recipient.id)) {
        const persistedRecipient = recipients.find(
          (envelopeRecipient) => envelopeRecipient.id === recipient.id,
        );

        return {
          ...recipient,
          signingOrder: persistedRecipient?.signingOrder ?? undefined,
        };
      }
      return recipient;
    });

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

        const signerActionAuth = signer.actionAuth;
        const recipientActionAuth = recipient.authOptions?.actionAuth || [];

        return (
          signer.email !== recipient.email ||
          signer.name !== recipient.name ||
          signer.role !== recipient.role ||
          (signer.signingOrder ?? null) !== (recipient.signingOrder ?? null) ||
          !isDeepEqual(signerActionAuth, recipientActionAuth)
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

  const recipientCountLimit = team.teamClaim.recipientCount;
  const isOverRecipientLimit =
    recipientCountLimit > 0 && watchedSigners.length > recipientCountLimit;

  return (
    <Card backdropBlur={false} className={classes.card}>
      <CardHeader className={classes.header}>
        <div>
          <CardTitle>Recipients</CardTitle>
          <CardDescription className={classes.description}>
            Add recipients to your document
          </CardDescription>
        </div>

        <div className={classes.actions}>
          {editorConfig.recipients?.allowAIDetection && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="outline"
                  type="button"
                  size="sm"
                  disabled={isSubmitting}
                  onClick={onDetectRecipientsClick}
                >
                  <SparkleIcon size={16} />
                </Button>
              </TooltipTrigger>

              <TooltipContent>
                {team.preferences.aiFeaturesEnabled ? (
                  <>Detect recipients with AI</>
                ) : (
                  <>Enable AI detection</>
                )}
              </TooltipContent>
            </Tooltip>
          )}

          <Button
            variant="outline"
            size="sm"
            disabled={isSubmitting || isUserAlreadyARecipient}
            onClick={() => onAddSelfSigner()}
          >
            Add Myself
          </Button>

          <Button
            variant="outline"
            type="button"
            className={classes.grow}
            size="sm"
            disabled={isSubmitting}
            onClick={() => onAddSigner()}
          >
            <PlusIcon className={classes.addIcon} size={20} />
            Add Signer
          </Button>
        </div>
      </CardHeader>

      <CardContent>
        {isOverRecipientLimit && (
          <Notice tone="danger" className={classes.limitAlert}>
            This envelope cannot have more than {recipientCountLimit} recipients. Please contact
            support if you need more.
          </Notice>
        )}

        <Form {...form}>
          <div
            data-hidden={
              (!editorConfig.recipients?.allowConfigureSigningOrder &&
                !team.teamClaim.flags.cfr21) ||
              undefined
            }
            className={classes.options}
          >
            {team.teamClaim.flags.cfr21 && (
              <div className={classes.checkRow}>
                <Checkbox
                  id="showAdvancedRecipientSettings"
                  checked={showAdvancedSettings}
                  onCheckedChange={(value) => setShowAdvancedSettings(Boolean(value))}
                />

                <label className={classes.checkLabel} htmlFor="showAdvancedRecipientSettings">
                  Show advanced settings
                </label>
              </div>
            )}

            {editorConfig.recipients?.allowConfigureSigningOrder && (
              <FormField
                control={form.control}
                name="signingOrder"
                render={({ field }) => (
                  <FormItem className={classes.checkRow}>
                    <FormControl>
                      <Checkbox
                        {...field}
                        id="signingOrder"
                        checked={field.value === DocumentSigningOrder.SEQUENTIAL}
                        onCheckedChange={(checked) => {
                          if (!checked && hasAssistantRole) {
                            setShowSigningOrderConfirmation(true);
                            return;
                          }

                          field.onChange(
                            checked
                              ? DocumentSigningOrder.SEQUENTIAL
                              : DocumentSigningOrder.PARALLEL,
                          );

                          // If sequential signing is turned off, disable dictate next signer
                          if (!checked) {
                            form.setValue("allowDictateNextSigner", false, {
                              shouldValidate: true,
                              shouldDirty: true,
                            });
                          }
                        }}
                        disabled={isSubmitting || hasDocumentBeenSent}
                      />
                    </FormControl>

                    <div className={classes.labelGroup}>
                      <FormLabel htmlFor="signingOrder" className={classes.checkLabel}>
                        Enable signing order
                      </FormLabel>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className={classes.help}>
                            <QuestionIcon size={14} />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className={classes.helpTooltip}>
                          <p>Add 2 or more signers to enable signing order.</p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </FormItem>
                )}
              />
            )}

            {isSigningOrderSequential && (
              <FormField
                control={form.control}
                name="allowDictateNextSigner"
                render={({ field: { value, ...field } }) => (
                  <FormItem className={classes.checkRow}>
                    <FormControl>
                      <Checkbox
                        {...field}
                        id="allowDictateNextSigner"
                        checked={value}
                        onCheckedChange={(checked) => {
                          field.onChange(checked);
                        }}
                        disabled={isSubmitting || hasDocumentBeenSent || !isSigningOrderSequential}
                      />
                    </FormControl>

                    <div className={classes.labelGroup}>
                      <FormLabel htmlFor="allowDictateNextSigner" className={classes.checkLabel}>
                        Allow signers to dictate next signer
                      </FormLabel>

                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className={classes.help}>
                            <QuestionIcon size={14} />
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className={classes.helpTooltip}>
                          <p>
                            When enabled, signers can choose who should sign next in the sequence
                            instead of following the predefined order.
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </div>
                  </FormItem>
                )}
              />
            )}
          </div>

          <RecipientStepList showAdvancedSettings={showAdvancedSettings} />

          <FormErrorMessage
            className={classes.error}
            // Dirty hack to handle errors when .root is populated for an array type
            error={"signers__root" in errors && errors["signers__root"]}
          />
        </Form>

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
      </CardContent>
    </Card>
  );
};
