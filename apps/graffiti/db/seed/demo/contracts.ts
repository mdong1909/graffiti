import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { DocumentSigningOrder, FieldType, RecipientRole } from "@graffiti/shared/records/enums.ts";
import { asc, eq } from "drizzle-orm";

import { cancelDocument } from "../../../src/tools/esignature/documents/cancel-document.server";
import { requestSignatures } from "../../../src/tools/esignature/documents/request-signatures.server";
import { sendDocument } from "../../../src/tools/esignature/documents/send-document.server";
import { setDocumentRecipients } from "../../../src/tools/esignature/documents/set-document-recipients.server";
import { updateDocumentMeta } from "../../../src/tools/esignature/documents/upsert-document-meta.server";
import { setFieldsForDocument } from "../../../src/tools/esignature/editor/set-fields-for-document.server";
import { completeRecipientSigning } from "../../../src/tools/esignature/signing/complete-recipient-signing.server";
import { rejectDocumentWithToken } from "../../../src/tools/esignature/signing/reject-document-with-token.server";
import { signEnvelopeField } from "../../../src/tools/esignature/signing/sign-envelope-field.server";
import { db } from "../../client";
import { envelopeItems, fields, recipients } from "../../schema/index";
import { assertFound } from "../utils";
import { SIGNATURE_LINES } from "./paper";
import type { Person } from "./people";
import { REQUEST } from "./people";

/** A member, or a vendor's person, who has no account and signs by their link. */
type Signer = Pick<Person, "name" | "email"> & Partial<Pick<Person, "id">>;

type ContractOptions = {
  estateId: number;
  sender: Person;
  fileId: string;
  signers: ReadonlyArray<Signer>;
  isInOrder?: boolean;
};

/** Asks for signatures on a file, with a signature, a name and a date for each signer. Nobody is asked until it is sent. */
export const draftContract = async ({
  estateId,
  sender,
  fileId,
  signers,
  isInOrder = false,
}: ContractOptions) => {
  const { id: envelopeId } = await requestSignatures({
    userId: sender.id,
    estateId,
    fileId,
    requestMetadata: REQUEST,
  });
  const about = {
    userId: sender.id,
    estateId,
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    requestMetadata: REQUEST,
  } as const;

  if (isInOrder) {
    await updateDocumentMeta({
      ...about,
      signingOrder: DocumentSigningOrder.SEQUENTIAL,
      message: "Please sign once it reaches you. It goes to the next person after that.",
    });
  }

  await setDocumentRecipients({
    ...about,
    recipients: signers.map(({ name, email }, index) => ({
      name,
      email,
      role: RecipientRole.SIGNER,
      signingOrder: index + 1,
    })),
  });

  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  );
  const asked = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
    orderBy: asc(recipients.signingOrder),
  });

  await setFieldsForDocument({
    ...about,
    fields: asked.flatMap(({ id: recipientId }, index) =>
      FIELDS.map(({ type, pageX, pageWidth }) => ({
        envelopeItemId: item.id,
        recipientId,
        type,
        pageNumber: 1,
        pageX,
        pageY: SIGNATURE_LINES[index],
        pageWidth,
        pageHeight: 5,
      })),
    ),
  });

  return envelopeId;
};

export const sendContract = async (options: ContractOptions) => {
  const envelopeId = await draftContract(options);

  await sendDocument({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    userId: options.sender.id,
    estateId: options.estateId,
    requestMetadata: REQUEST,
  });

  return envelopeId;
};

/** Fills in the signer's fields and signs, which seals the contract once everyone has. */
export const signContract = async (envelopeId: string, signer: Signer) => {
  const { id: recipientId, token } = await findRecipient(envelopeId, signer);
  const own = await db.query.fields.findMany({
    where: eq(fields.recipientId, recipientId),
    orderBy: asc(fields.id),
  });

  for (const { id: fieldId, type, inserted } of own) {
    if (!inserted) {
      await signEnvelopeField({
        token,
        fieldId,
        fieldValue:
          type === FieldType.DATE
            ? { type, value: true }
            : {
                type: type === FieldType.SIGNATURE ? FieldType.SIGNATURE : FieldType.NAME,
                value: signer.name,
              },
        requestMetadata: REQUEST.requestMetadata,
      });
    }
  }

  await completeRecipientSigning({
    token,
    envelopeId,
    agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
    // Members sign while signed in. The session is only looked up when they have to confirm who they are.
    viewer: signer.id === undefined ? undefined : { userId: signer.id, sessionId: 0 },
    requestMetadata: REQUEST.requestMetadata,
  });
};

export const refuseContract = async (envelopeId: string, signer: Signer, reason: string) => {
  const { token } = await findRecipient(envelopeId, signer);

  await rejectDocumentWithToken({
    token,
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    reason,
    viewerId: signer.id,
    requestMetadata: REQUEST.requestMetadata,
  });
};

export const cancelContract = async (
  envelopeId: string,
  { estateId, sender, reason }: { estateId: number; sender: Person; reason: string },
) => {
  await cancelDocument({
    id: {
      type: "envelopeId",
      id: envelopeId,
    },
    userId: sender.id,
    estateId,
    reason,
    requestMetadata: REQUEST,
  });
};

const FIELDS = [
  { type: FieldType.SIGNATURE, pageX: 11, pageWidth: 28 },
  { type: FieldType.NAME, pageX: 42, pageWidth: 24 },
  { type: FieldType.DATE, pageX: 69, pageWidth: 20 },
];

const findRecipient = async (envelopeId: string, { email }: Signer) => {
  const asked = await db.query.recipients.findMany({
    where: eq(recipients.envelopeId, envelopeId),
  });

  return assertFound(
    asked.find((recipient) => recipient.email === email),
    `signer ${email}`,
  );
};
