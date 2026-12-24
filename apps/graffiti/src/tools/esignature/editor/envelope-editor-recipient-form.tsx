import {
  ZEditorRecipientsFormSchema,
  updateEditorSigners,
} from "@graffiti/client/hooks/use-editor-recipients.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { DocumentSigningOrder, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { normalizeGroupedSigningOrders } from "@graffiti/shared/utils/recipient-groups.ts";
import { HelpTip } from "@graffiti/ui/HelpTip";
import { Button, Checkbox, Group, Input, Paper, Text, Title } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useRef } from "react";
import { Controller, FormProvider, useFieldArray, useFormState, useWatch } from "react-hook-form";

import { useOptionalSession } from "~/client/auth/session";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { RecipientStepList } from "./recipient-step-list";

import classes from "./envelope-editor-recipient-form.module.css";

export const EnvelopeEditorRecipientForm = () => {
  const { envelope, setRecipientsDebounced, updateEnvelope, editorRecipients, editorConfig } =
    useCurrentEnvelopeEditor();

  const { sessionData } = useOptionalSession();

  const user = sessionData?.user;

  const isFirstRender = useRef(true);
  const { recipients } = envelope;

  const { form } = editorRecipients;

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

  // Dupecode/Inefficient: Done because native isValid won't work for our usecase.
  const saveChanges = useEffectEvent(() => {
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
  });

  useEffect(() => {
    saveChanges();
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
