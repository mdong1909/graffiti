import {
  ZEditorRecipientsFormSchema,
  updateEditorSigners,
} from "@graffiti/client/hooks/use-editor-recipients.ts";
import { nanoid } from "@graffiti/shared/id.ts";
import { DocumentSigningOrder, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { normalizeGroupedSigningOrders } from "@graffiti/shared/utils/recipient-groups.ts";
import { Button, Checkbox, Group, Input, Stack } from "@mantine/core";
import { PlusIcon } from "@phosphor-icons/react";
import { useEffect, useEffectEvent, useRef } from "react";
import { Controller, FormProvider, useFieldArray, useFormState, useWatch } from "react-hook-form";

import { useOptionalSession } from "~/client/auth/session";

import { useCurrentEnvelopeEditor } from "./envelope-editor-provider";
import { RecipientStepList } from "./recipient-step-list";

export const EnvelopeEditorRecipientForm = () => {
  const {
    envelope,
    setRecipientsDebounced,
    updateEnvelope,
    editorRecipients,
    isCscMode,
    hasUnsavedRecipients,
    hasUnsavedSettings,
  } = useCurrentEnvelopeEditor();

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

    // What's put back as it's stored still has to replace the edit that's waiting to be saved.
    if (hasSignersChanged || hasUnsavedRecipients) {
      setRecipientsDebounced(envelopeRecipients);
    }

    if (hasSigningOrderChanged || hasUnsavedSettings) {
      updateEnvelope({
        meta: {
          signingOrder: validatedFormValues.data.signingOrder,
        },
      });
    }
  });

  useEffect(() => {
    saveChanges();
  }, [formValues]);

  return (
    <FormProvider {...form}>
      <Stack gap="sm">
        <RecipientStepList />

        {signersErrorMessage && <Input.Error>{signersErrorMessage}</Input.Error>}

        <Group justify="space-between" gap="sm">
          <Group gap="xs">
            <Button
              variant="default"
              size="xs"
              leftSection={<PlusIcon size={14} />}
              disabled={isSubmitting}
              onClick={() => onAddSigner()}
            >
              Add signer
            </Button>

            <Button
              variant="default"
              size="xs"
              disabled={isSubmitting || isUserAlreadyARecipient}
              onClick={() => onAddSelfSigner()}
            >
              Add myself
            </Button>
          </Group>

          {!isCscMode && (
            <Controller
              control={form.control}
              name="signingOrder"
              render={({ field }) => (
                <Checkbox
                  {...field}
                  id="signingOrder"
                  label="Sign in this order"
                  checked={field.value === DocumentSigningOrder.SEQUENTIAL}
                  onChange={(event) => {
                    const { checked } = event.currentTarget;

                    field.onChange(
                      checked ? DocumentSigningOrder.SEQUENTIAL : DocumentSigningOrder.PARALLEL,
                    );
                  }}
                  disabled={isSubmitting}
                />
              )}
            />
          )}
        </Group>
      </Stack>
    </FormProvider>
  );
};

const getErrorMessage = (error: unknown) =>
  typeof error === "object" &&
  error !== null &&
  "message" in error &&
  typeof error.message === "string"
    ? error.message
    : null;
