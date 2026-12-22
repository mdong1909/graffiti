import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { TDocumentAccessAuth } from "@graffiti/shared/types/document-auth.ts";
import { extractDocumentAuthMethods } from "@graffiti/shared/utils/document-auth.ts";
import { useCurrentEnvelopeRender } from "@graffiti/ui/providers/envelope-render-provider";
import { useState } from "react";

import { DocumentSigningCompleteDialog } from "./document-signing-complete-dialog";
import type { SigningProof } from "./document-signing-complete-dialog";
import { useRequiredEnvelopeSigningContext } from "./envelope-signing-provider";
import { scrollToSigningField } from "./scroll-to-signing-field";
import {
  completeSigning,
  confirmSigningWithPasskey,
  confirmSigningWithPassword,
} from "./sign-routes";

export const EnvelopeSignerCompleteDialog = () => {
  const {
    envelope,
    setShowPendingFieldTooltip,
    pendingRecipientSigningItems,
    recipient,
    nextRecipient,
    fullName,
    confirmation,
    waitForFieldSaves,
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
    accessAuthOptions?: TDocumentAccessAuth,
    proof?: SigningProof,
  ) => {
    setIsPending(true);

    // Someone who fills in a field and completes at once must not sign without it.
    if (!(await waitForFieldSaves())) {
      setIsPending(false);

      throw new AppError("FIELDS_NOT_SAVED", {
        message: "A field could not be saved",
      });
    }

    // The sender may leave the name empty; the document then gets the one the signer goes by.
    const missingName = recipient.name ? undefined : fullName.trim();

    const complete = async () =>
      await completeSigning(recipient.token, {
        envelopeId: envelope.id,
        accessAuthOptions,
        confirmationId: proof && (await confirmIdentity(recipient.token, proof)),
        recipientOverride: missingName ? { name: missingName } : undefined,
        ...(nextSigner?.email && nextSigner?.name ? { nextSigner } : null),
      });

    const result = await complete().finally(() => setIsPending(false));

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

  const { derivedRecipientAccessAuth } = extractDocumentAuthMethods({
    documentAuth: envelope.authOptions,
    recipientAuth: recipient.authOptions,
  });

  const isSubmitting = isPending || isRedirecting;

  return (
    <DocumentSigningCompleteDialog
      isSubmitting={isSubmitting}
      confirmation={confirmation}
      isCodeRequired={derivedRecipientAccessAuth.includes("TWO_FACTOR_AUTH")}
      onSignatureComplete={handleOnCompleteClick}
      documentTitle={envelope.title}
      isComplete={pendingRecipientSigningItems.length === 0}
      fieldsValidated={handleOnNextFieldClick}
      recipient={recipient}
      allowDictateNextSigner={Boolean(
        nextRecipient && envelope.documentMeta.allowDictateNextSigner,
      )}
      defaultNextSigner={
        nextRecipient ? { name: nextRecipient.name, email: nextRecipient.email } : undefined
      }
      buttonSize="sm"
      position="center"
    />
  );
};

const confirmIdentity = async (token: string, proof: SigningProof) =>
  proof.type === "PASSWORD"
    ? await confirmSigningWithPassword(token, proof.password)
    : await confirmSigningWithPasskey(token);
