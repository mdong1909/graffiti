import { useCurrentEnvelopeRender } from '@documenso/lib/client-only/providers/envelope-render-provider';
import type { TRecipientAccessAuth } from '@documenso/lib/types/document-auth';
import { mapSecondaryIdToDocumentId } from '@documenso/lib/utils/envelope';
import { trpc } from '@documenso/trpc/react';
import { useToast } from '@documenso/ui/primitives/use-toast';
import { useLingui } from '@lingui/react/macro';
import { FieldType } from '@prisma/client';
import { useMemo, useState } from 'react';

import { scrollToSigningField } from '~/utils/scroll-to-signing-field';

import { DocumentSigningCompleteDialog } from '../document-signing/document-signing-complete-dialog';
import { useRequiredEnvelopeSigningContext } from '../document-signing/envelope-signing-provider';

export const EnvelopeSignerCompleteDialog = () => {
  const { t } = useLingui();
  const { toast } = useToast();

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

  const { mutateAsync: completeDocument, isPending } = trpc.recipient.completeDocumentWithToken.useMutation();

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
    const result = await completeDocument({
      token: recipient.token,
      documentId: mapSecondaryIdToDocumentId(envelope.secondaryId),
      accessAuthOptions,
      recipientOverride: recipientDetails,
      ...(nextSigner?.email && nextSigner?.name ? { nextSigner } : null),
    });

    // TSP envelopes can't be completed via the SES path; the mutation returns
    // a credential-scope OAuth URL the recipient must follow to acquire a SAD
    // before the sync sign mutation can run. Short-circuit here so the
    // analytics / completion handlers don't run with a still-unsigned doc.
    if (result.status === 'REDIRECT') {
      setIsRedirecting(true);

      window.location.href = result.redirectUrl;
      return;
    }

    // The document was already completed by an earlier request (retry,
    // stale tab or concurrent submission). Let the user know this click
    // didn't complete the document, then continue to the completed page.
    if (result.status === 'ALREADY_SIGNED') {
      toast({
        title: t`Document already signed`,
        description: t`This document was already signed and no further action was taken.`,
      });
    }

    handleDocumentCompleted();
  };

  const recipientPayload = useMemo(
    () => ({
      name:
        recipient.name || fullName || recipient.fields.find((field) => field.type === FieldType.NAME)?.customText || '',
      email:
        recipient.email || email || recipient.fields.find((field) => field.type === FieldType.EMAIL)?.customText || '',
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
      allowDictateNextSigner={Boolean(nextRecipient && envelope.documentMeta.allowDictateNextSigner)}
      disableNameInput={recipient.name !== ''}
      defaultNextSigner={nextRecipient ? { name: nextRecipient.name, email: nextRecipient.email } : undefined}
      buttonSize="sm"
      position="center"
    />
  );
};
