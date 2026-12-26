import { DEFAULT_DOCUMENT_DATE_FORMAT } from "@graffiti/shared/constants/date-formats.ts";
import { DEFAULT_DOCUMENT_TIME_ZONE } from "@graffiti/shared/constants/time-zones.ts";
import { FieldType, SigningStatus } from "@graffiti/shared/records/enums.ts";
import type { Field, Recipient } from "@graffiti/shared/records/rows.ts";
import type { TConfirmationMethods } from "@graffiti/shared/types/identity-confirmation.ts";
import type {
  TSignEnvelopeFieldResponse,
  TSignEnvelopeFieldValue,
} from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { isRequiredField } from "@graffiti/shared/utils/advanced-fields-helpers.ts";
import { getPendingFields, isFinishedBySave } from "@graffiti/shared/utils/signing-items.ts";
import type { PendingField } from "@graffiti/shared/utils/signing-items.ts";
import { DateTime } from "luxon";
import { createContext, useContext, useMemo, useRef, useState } from "react";

import type { EnvelopeForSigningResponse } from "~/tools/esignature/signing/get-envelope-for-recipient-signing.server";

import { createFieldSaveQueue } from "./field-save-queue";
import { scrollToSigningField } from "./scroll-to-signing-field";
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

  /**
   * Until when having signed in counts as confirming. Null when it doesn't.
   */
  confirmedUntil: Date | null;

  recipient: EnvelopeForSigningResponse["recipient"];
  recipientFields: Array<Field>;

  /**
   * Fields which still require action before the recipient can complete, in document order.
   */
  pendingRecipientFields: Array<PendingField>;

  /**
   * Every field which counts towards the recipient's progress: the required ones, plus
   * optional ones which have been filled in but break their rule.
   */
  requiredRecipientFields: Array<Field>;
  otherRecipientCompletedFields: Array<
    Field & {
      recipient: Pick<Recipient, "name" | "email" | "signingStatus" | "role">;
    }
  >;

  /**
   * Signs a field.
   *
   * Pass a function for a value worked out from what the field holds now. It is called once the
   * saves before this one are done, so a quick second click builds on the first.
   */
  signField: (_fieldId: string, _value: TSignEnvelopeFieldValue | GetFieldValue) => Promise<void>;

  /**
   * IDs of every field currently being signed.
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
  confirmedUntil?: Date | null;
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

  const prefillField = <T extends { type: FieldType; inserted: boolean; customText: string }>(
    field: T,
  ): T => {
    if (field.type !== FieldType.DATE || field.inserted) {
      return field;
    }

    return {
      ...field,
      customText: formattedDate,
      inserted: true,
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
  confirmedUntil = null,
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
   * Replace the provided field in the local envelope data.
   */
  const setSignedField = (signedField: TSignEnvelopeFieldResponse["signedField"]) => {
    const replaceField = <T extends { id: string }>(field: T): T =>
      field.id === signedField.id ? { ...field, ...signedField } : field;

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

  const [signature, setSignature] = useState<string | null>(
    initialSignature ||
      envelopeData.recipientSignature?.signatureImageAsBase64 ||
      envelopeData.recipientSignature?.typedSignature ||
      null,
  );

  const pendingRecipientFields = useMemo(
    () => getPendingFields(envelopeData.recipient.fields),
    [envelopeData.recipient.fields],
  );

  // Pending optional fields are included so the remaining count can never exceed the total.
  const requiredRecipientFields = useMemo(() => {
    const pendingFieldIds = new Set(pendingRecipientFields.map(({ field }) => field.id));

    return envelopeData.recipient.fields.filter(
      (field) => isRequiredField(field) || pendingFieldIds.has(field.id),
    );
  }, [envelopeData.recipient.fields, pendingRecipientFields]);

  /**
   * All the fields for the actual recipient.
   */
  const recipientFields = useMemo(() => {
    return envelopeData.recipient.fields;
  }, [envelopeData.recipient.fields]);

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

  // One entry for each save, so a field stays marked until the last of its saves is done.
  const [savingFieldIds, setSavingFieldIds] = useState<Array<string>>([]);

  const signingFieldIds = useMemo(() => new Set(savingFieldIds), [savingFieldIds]);

  const signField = async (fieldId: string, value: TSignEnvelopeFieldValue | GetFieldValue) => {
    setSavingFieldIds((previous) => [...previous, fieldId]);

    try {
      await fieldSaveQueue.run(fieldId, async () => {
        const { signedField } = await signFieldWithToken(recipient.token, {
          fieldId,
          fieldValue: typeof value === "function" ? value(getLatestField(fieldId)) : value,
        });

        const before = findRecipientField(fieldId);

        setSignedField(signedField);

        const after = findRecipientField(fieldId);

        if (before && after && isFinishedBySave({ before, after })) {
          goToNextField();
        }
      });
    } finally {
      setSavingFieldIds((previous) => previous.toSpliced(previous.indexOf(fieldId), 1));
    }
  };

  const findRecipientField = (fieldId: string) =>
    latestEnvelopeData.current.recipient.fields.find(({ id }) => id === fieldId);

  const goToNextField = () => {
    const [nextField] = getPendingFields(latestEnvelopeData.current.recipient.fields);

    if (!nextField) {
      setShowPendingFieldTooltip(false);
      return;
    }

    setShowPendingFieldTooltip(true);
    scrollToSigningField(nextField.field, { isStillWhenVisible: true });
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
        confirmedUntil,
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
        pendingRecipientFields,
        requiredRecipientFields,

        otherRecipientCompletedFields,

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
