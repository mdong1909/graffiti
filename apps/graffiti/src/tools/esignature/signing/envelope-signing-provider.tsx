import { DEFAULT_DOCUMENT_DATE_FORMAT } from "@graffiti/shared/constants/date-formats.ts";
import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { FieldType, RecipientRole, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import type { TConfirmationMethods } from "@graffiti/shared/types/identity-confirmation.ts";
import type {
  TSignEnvelopeFieldResponse,
  TSignEnvelopeFieldValue,
} from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { getNextDictatableRecipient } from "@graffiti/shared/utils/recipient-groups.ts";
import { isRecipientBefore } from "@graffiti/shared/utils/recipients.ts";
import {
  getSigningItemPendingFields,
  getSigningItems,
  isSigningItemPending,
} from "@graffiti/shared/utils/signing-items.ts";
import type { SigningItem } from "@graffiti/shared/utils/signing-items.ts";
import { DateTime } from "luxon";
import { createContext, useContext, useMemo, useRef, useState } from "react";

import type { EnvelopeForSigningResponse } from "~/tools/esignature/signing/get-envelope-for-recipient-signing.server";

import { createFieldSaveQueue } from "./field-save-queue";
import { signField as signFieldWithToken } from "./sign-routes";

type EnvelopeSigningContextValue = {
  fullName: string;
  setFullName: (_value: string) => void;
  email: string;
  setEmail: (_value: string) => void;
  signature: string | null;
  setSignature: (_value: string | null) => void;

  showPendingFieldTooltip: boolean;
  setShowPendingFieldTooltip: (_value: boolean) => void;

  envelopeData: EnvelopeForSigningResponse;
  envelope: EnvelopeForSigningResponse["envelope"];

  /**
   * What the signer can confirm with when they complete. Null for a vendor, who signs by link.
   */
  confirmation: TConfirmationMethods | null;

  recipient: EnvelopeForSigningResponse["recipient"];
  recipientFields: Array<Field>;

  /**
   * Every signing item for the recipient, where fields in a group form a single item.
   */
  recipientSigningItems: Array<SigningItem>;

  /**
   * Signing items which still require action before the recipient can complete, sorted
   * by document order.
   */
  pendingRecipientSigningItems: Array<SigningItem>;

  /**
   * Every field the recipient still has to fill in, with each field in a group counted.
   */
  recipientFieldsRemaining: Array<Field>;

  /**
   * Every field which counts towards the recipient's progress: the fields of required
   * items, plus optional items which have been filled in but break their rule.
   */
  requiredRecipientFields: Array<Field>;
  selectedAssistantRecipientFields: Array<Field>;
  nextRecipient: EnvelopeForSigningResponse["envelope"]["recipients"][number] | null;
  otherRecipientCompletedFields: Array<
    Field & {
      recipient: Pick<Recipient, "name" | "email" | "signingStatus" | "role">;
    }
  >;
  assistantRecipients: EnvelopeForSigningResponse["envelope"]["recipients"];
  assistantFields: Array<Field>;
  setSelectedAssistantRecipientId: (_value: number | null) => void;
  selectedAssistantRecipient: EnvelopeForSigningResponse["envelope"]["recipients"][number] | null;

  /**
   * Signs a field. The rest of its group is updated with it, so every affected field is
   * returned.
   *
   * Pass a function for a value worked out from what the field holds now. It is called once the
   * saves before this one are done, so a quick second click builds on the first.
   */
  signField: (
    _fieldId: string,
    _value: TSignEnvelopeFieldValue | GetFieldValue,
  ) => Promise<Array<Pick<Field, "id" | "type" | "inserted" | "customText">>>;

  /**
   * IDs of every field currently being signed, including the other fields of any group
   * the signed fields belong to, since the whole group is updated together.
   */
  signingFieldIds: Set<string>;

  /**
   * Waits until no field is being saved, and says whether everything it waited for was saved.
   */
  waitForFieldSaves: () => Promise<boolean>;
};

type GetFieldValue = (
  _field: EnvelopeForSigningResponse["envelope"]["recipients"][number]["fields"][number],
) => TSignEnvelopeFieldValue;

const EnvelopeSigningContext = createContext<EnvelopeSigningContextValue | null>(null);

const useEnvelopeSigningContext = () => {
  return useContext(EnvelopeSigningContext);
};

export const useRequiredEnvelopeSigningContext = () => {
  const context = useEnvelopeSigningContext();

  if (!context) {
    throw new Error("Signing context is required");
  }

  return context;
};

export interface EnvelopeSigningProviderProps {
  fullName?: string | null;
  email?: string | null;
  signature?: string | null;
  envelopeData: EnvelopeForSigningResponse;
  confirmation: TConfirmationMethods | null;
  children: React.ReactNode;
}

/**
 * Inject prefilled date fields for the current recipient.
 *
 * The dates are filled in correctly when the recipient "completes" the document.
 */
const prefillDateFields = (data: EnvelopeForSigningResponse): EnvelopeForSigningResponse => {
  const { timezone, dateFormat } = data.envelope.documentMeta;

  const formattedDate = DateTime.now()
    .setZone(timezone ?? DEFAULT_DOCUMENT_TIME_ZONE)
    .toFormat(dateFormat ?? DEFAULT_DOCUMENT_DATE_FORMAT);

  const prefillField = <
    T extends { type: FieldType; inserted: boolean; customText: string; fieldMeta: unknown },
  >(
    field: T,
  ): T => {
    if (field.type !== FieldType.DATE || field.inserted) {
      return field;
    }

    return {
      ...field,
      customText: formattedDate,
      inserted: true,
      fieldMeta: {
        ...(typeof field.fieldMeta === "object" ? field.fieldMeta : null),
        readOnly: true,
      },
    };
  };

  return {
    ...data,
    envelope: {
      ...data.envelope,
      recipients: data.envelope.recipients.map((recipient) => ({
        ...recipient,
        fields: recipient.fields.map(prefillField),
      })),
    },
    recipient: {
      ...data.recipient,
      fields: data.recipient.fields.map(prefillField),
    },
  };
};

export const EnvelopeSigningProvider = ({
  fullName: initialFullName,
  email: initialEmail,
  signature: initialSignature,
  envelopeData: initialEnvelopeData,
  confirmation,
  children,
}: EnvelopeSigningProviderProps) => {
  const [envelopeData, setEnvelopeData] = useState(() => prefillDateFields(initialEnvelopeData));

  const { envelope, recipient } = envelopeData;

  // A queued save reads the fields as the save before it left them, which can be before React has rendered them.
  const latestEnvelopeData = useRef(envelopeData);
  const [fieldSaveQueue] = useState(createFieldSaveQueue);

  const [fullName, setFullName] = useState(initialFullName || "");
  const [email, setEmail] = useState(initialEmail || "");

  const [showPendingFieldTooltip, setShowPendingFieldTooltip] = useState(false);

  /**
   * Replace the provided fields in the local envelope data.
   */
  const setSignedFields = (signedFields: TSignEnvelopeFieldResponse["signedFields"]) => {
    const signedFieldsById = new Map(signedFields.map((field) => [field.id, field]));

    const replaceField = <T extends { id: string }>(field: T): T => {
      const signedField = signedFieldsById.get(field.id);

      return signedField ? { ...field, ...signedField } : field;
    };

    const previous = latestEnvelopeData.current;

    latestEnvelopeData.current = {
      ...previous,
      envelope: {
        ...previous.envelope,
        recipients: previous.envelope.recipients.map((recipient) => ({
          ...recipient,
          fields: recipient.fields.map(replaceField),
        })),
      },
      recipient: {
        ...previous.recipient,
        fields: previous.recipient.fields.map(replaceField),
      },
    };

    setEnvelopeData(latestEnvelopeData.current);
  };

  // Ensure the user signature doesn't show up if it's not allowed.
  const [signature, setSignature] = useState(
    (() => {
      const sig = initialSignature || "";
      const isBase64 = isBase64Image(sig);

      if (
        !sig &&
        (envelope.documentMeta.uploadSignatureEnabled ||
          envelope.documentMeta.drawSignatureEnabled) &&
        envelopeData.recipientSignature?.signatureImageAsBase64
      ) {
        return envelopeData.recipientSignature.signatureImageAsBase64;
      }

      if (
        !sig &&
        envelope.documentMeta.typedSignatureEnabled &&
        envelopeData.recipientSignature?.typedSignature
      ) {
        return envelopeData.recipientSignature.typedSignature;
      }

      if (
        isBase64 &&
        (envelope.documentMeta.uploadSignatureEnabled || envelope.documentMeta.drawSignatureEnabled)
      ) {
        return sig;
      }

      if (!isBase64 && envelope.documentMeta.typedSignatureEnabled) {
        return sig;
      }

      return null;
    })(),
  );

  /**
   * Every signing item for the actual recipient, sorted by document order.
   */
  const recipientSigningItems = useMemo(
    () => getSigningItems(envelopeData.recipient.fields, envelope.envelopeItems),
    [envelopeData.recipient.fields, envelope.envelopeItems],
  );

  const pendingRecipientSigningItems = useMemo(
    () => recipientSigningItems.filter(isSigningItemPending),
    [recipientSigningItems],
  );

  const recipientFieldsRemaining = useMemo(
    () => pendingRecipientSigningItems.flatMap(getSigningItemPendingFields),
    [pendingRecipientSigningItems],
  );

  // Pending optional items are included so the remaining count can never exceed the total.
  const requiredRecipientFields = useMemo(
    () =>
      recipientSigningItems
        .filter((item) => item.isRequired || isSigningItemPending(item))
        .flatMap((item) => item.fields),
    [recipientSigningItems],
  );

  /**
   * All the fields for the actual recipient.
   */
  const recipientFields = useMemo(() => {
    return envelopeData.recipient.fields;
  }, [envelopeData.recipient.fields]);

  /**
   * Assistant recipients are those positioned strictly after the assistant —
   * never their own group peers.
   */
  const assistantRecipients = useMemo(() => {
    if (recipient.role !== RecipientRole.ASSISTANT) {
      return [];
    }

    return envelope.recipients.filter((r) => isRecipientBefore(recipient, r));
  }, [envelope.recipients, recipient]);

  /**
   * Assistant fields are those fulfill all of the following:
   * - From recipients that have not signed
   * - After the assistant signing order
   * - Are not signature fields
   */
  const assistantFields = useMemo(() => {
    return assistantRecipients
      .filter((r) => r.signingStatus !== SigningStatus.SIGNED)
      .flatMap((r) => r.fields.filter((field) => field.type !== FieldType.SIGNATURE));
  }, [assistantRecipients]);

  /**
   * The recipient that the assistant has currently selected to sign on behalf of.
   */
  const [selectedAssistantRecipientId, setSelectedAssistantRecipientId] = useState<number | null>(
    assistantRecipients[0]?.id || null,
  );

  const selectedAssistantRecipient = useMemo(() => {
    return envelope.recipients.find((r) => r.id === selectedAssistantRecipientId) || null;
  }, [envelope.recipients, selectedAssistantRecipientId]);

  const selectedAssistantRecipientFields = useMemo(() => {
    return assistantFields.filter((field) => field.recipientId === selectedAssistantRecipient?.id);
  }, [assistantFields, selectedAssistantRecipient]);

  /**
   * Fields that have been completed by other recipients.
   */
  const otherRecipientCompletedFields = envelope.recipients
    .filter(({ signingStatus }) => signingStatus === SigningStatus.SIGNED)
    .flatMap((recipient) =>
      recipient.fields.map((field) => ({
        ...field,
        recipient: {
          name: recipient.name,
          email: recipient.email,
          signingStatus: recipient.signingStatus,
          role: recipient.role,
        },
      })),
    )
    .filter((field) => field.inserted);

  const nextRecipient = useMemo(() => {
    if (envelope.documentMeta.signingOrder !== "SEQUENTIAL") {
      return null;
    }

    return getNextDictatableRecipient({
      recipients: envelope.recipients,
      currentRecipientId: recipient.id,
    });
  }, [envelope.documentMeta.signingOrder, envelope.recipients, recipient.id]);

  // One entry for each save, so a field stays marked until the last of its saves is done.
  const [fieldIdsBySave, setFieldIdsBySave] = useState<Array<Array<string>>>([]);

  const signingFieldIds = useMemo(() => new Set(fieldIdsBySave.flat()), [fieldIdsBySave]);

  const signField = async (fieldId: string, value: TSignEnvelopeFieldValue | GetFieldValue) => {
    const allFields = envelope.recipients.flatMap((currentRecipient) => currentRecipient.fields);
    const groupId = allFields.find((field) => field.id === fieldId)?.groupId;

    const affectedFieldIds = groupId
      ? allFields.filter((field) => field.groupId === groupId).map((field) => field.id)
      : [fieldId];

    setFieldIdsBySave((previous) => [...previous, affectedFieldIds]);

    try {
      return await fieldSaveQueue.run(groupId ?? fieldId, async () => {
        const { signedFields } = await signFieldWithToken(recipient.token, {
          fieldId,
          fieldValue: typeof value === "function" ? value(getLatestField(fieldId)) : value,
        });

        setSignedFields(signedFields);

        return signedFields;
      });
    } finally {
      setFieldIdsBySave((previous) =>
        previous.filter((savedFieldIds) => savedFieldIds !== affectedFieldIds),
      );
    }
  };

  const getLatestField = (fieldId: string) => {
    const field = latestEnvelopeData.current.envelope.recipients
      .flatMap((currentRecipient) => currentRecipient.fields)
      .find(({ id }) => id === fieldId);

    if (!field) {
      throw new Error(`Field ${fieldId} is not on this document`);
    }

    return field;
  };

  return (
    <EnvelopeSigningContext.Provider
      value={{
        confirmation,
        fullName,
        setFullName,
        email,
        setEmail,
        signature,
        setSignature,
        envelopeData,
        envelope,

        showPendingFieldTooltip,
        setShowPendingFieldTooltip,

        recipient,
        recipientFields,
        recipientSigningItems,
        pendingRecipientSigningItems,
        recipientFieldsRemaining,
        requiredRecipientFields,
        nextRecipient,

        otherRecipientCompletedFields,
        assistantRecipients,
        assistantFields,
        setSelectedAssistantRecipientId,
        selectedAssistantRecipient,
        selectedAssistantRecipientFields,

        signingFieldIds,
        signField,
        waitForFieldSaves: fieldSaveQueue.waitForSaves,
      }}
    >
      {children}
    </EnvelopeSigningContext.Provider>
  );
};

EnvelopeSigningProvider.displayName = "EnvelopeSigningProvider";
