import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { TRecipientAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { useCurrentEnvelopeRender } from "@graffiti/ui/providers/envelope-render-provider";
import { useMemo, useState } from "react";

import { completeSigning } from "~/client/signing/sign-routes";
import { scrollToSigningField } from "~/utils/scroll-to-signing-field";

import { DocumentSigningCompleteDialog } from "../document-signing/document-signing-complete-dialog";
import { useRequiredEnvelopeSigningContext } from "../document-signing/envelope-signing-provider";

export const EnvelopeSignerCompleteDialog = () => {
  const {
    envelope,
    setShowPendingFieldTooltip,
    pendingRecipientSigningItems,
    recipient,
    nextRecipient,
    email,
    fullName,
  } = useRequiredEnvelopeSigningContext();

  const { currentEnvelopeItem, setCurrentEnvelopeItem } = useCurrentEnvelopeRender();

  const [isPending, setIsPending] = useState(false);

  // Keeps the trigger locked while the browser navigates away.
  const [isRedirecting, setIsRedirecting] = useState(false);

  const handleDocumentCompleted = () => {
    setIsRedirecting(true);

    if (envelope.documentMeta.redirectUrl) {
      window.location.href = envelope.documentMeta.redirectUrl;
    } else {
      window.location.href = `/sign/${recipient.token}/complete`;
    }
  };

  const handleOnNextFieldClick = () => {
    // A group is pointed out on its first field, which is where the pending tooltip sits.
    const nextField = pendingRecipientSigningItems[0]?.primaryField;

    if (!nextField) {
      setShowPendingFieldTooltip(false);
      return;
    }

    setShowPendingFieldTooltip(true);

    scrollToSigningField({
      field: nextField,
      currentEnvelopeItemId: currentEnvelopeItem?.id,
      setCurrentEnvelopeItem,
    });
  };

  const handleOnCompleteClick = async (
    nextSigner?: { name: string; email: string },
    accessAuthOptions?: TRecipientAccessAuth,
    recipientDetails?: { name: string; email: string },
  ) => {
    setIsPending(true);

    const result = await completeSigning(recipient.token, {
      envelopeId: envelope.id,
      accessAuthOptions,
      recipientOverride: recipientDetails,
      ...(nextSigner?.email && nextSigner?.name ? { nextSigner } : null),
    }).finally(() => setIsPending(false));

    // TSP envelopes can't be completed via the SES path; the mutation returns
    // a credential-scope OAuth URL the recipient must follow to acquire a SAD
    // before the sync sign mutation can run. Short-circuit here so the
    // analytics / completion handlers don't run with a still-unsigned doc.
    if (result.status === "REDIRECT") {
      setIsRedirecting(true);

      window.location.href = result.redirectUrl;
      return;
    }

    handleDocumentCompleted();
  };

  const recipientPayload = useMemo(
    () => ({
      name:
        recipient.name ||
        fullName ||
        recipient.fields.find((field) => field.type === FieldType.NAME)?.customText ||
        "",
      email:
        recipient.email ||
        email ||
        recipient.fields.find((field) => field.type === FieldType.EMAIL)?.customText ||
        "",
    }),
    [email, fullName, recipient.email, recipient.name, recipient.fields],
  );

  const isSubmitting = isPending || isRedirecting;

  return (
    <DocumentSigningCompleteDialog
      isSubmitting={isSubmitting}
      recipientPayload={recipientPayload}
      onSignatureComplete={handleOnCompleteClick}
      documentTitle={envelope.title}
      isComplete={pendingRecipientSigningItems.length === 0}
      fieldsValidated={handleOnNextFieldClick}
      recipient={recipient}
      allowDictateNextSigner={Boolean(
        nextRecipient && envelope.documentMeta.allowDictateNextSigner,
      )}
      disableNameInput={recipient.name !== ""}
      defaultNextSigner={
        nextRecipient ? { name: nextRecipient.name, email: nextRecipient.email } : undefined
      }
      buttonSize="sm"
      position="center"
    />
  );
};
