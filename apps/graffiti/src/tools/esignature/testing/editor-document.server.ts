import { nanoid, prefixedId } from "@graffiti/shared/id.ts";
import { FieldType } from "@graffiti/shared/records/enums.ts";
import type { Field } from "@graffiti/shared/records/rows.ts";
import type { TSignEnvelopeFieldRequest } from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { createRecipientAuthOptions } from "@graffiti/shared/utils/document-auth.ts";
import { asc, eq } from "drizzle-orm";

import { db } from "../../../../db/client";
import { documentDatas, envelopeItems, fields, recipients } from "../../../../db/schema/index";
import { seedBlankDocument } from "../../../../db/seed/documents";
import { seedTestEmail, seedUser } from "../../../../db/seed/users";
import { assertFound } from "../../../../db/seed/utils";
import { callFateAs } from "../../../server/fate/call-fate-as";
import type { FateResult } from "../../../server/fate/call-fate-as";
import { completeRecipientSigning } from "../signing/complete-recipient-signing.server";
import { signEnvelopeField } from "../signing/sign-envelope-field.server";

type FieldDraft = {
  type: FieldType;
  positionY: number;
  fieldMeta?: unknown;
  groupId?: string | null;
  externalId?: string | null;
};

export type FieldInput = FieldDraft & {
  id?: string;
  envelopeItemId: string;
  recipientId: number;
  page: number;
  positionX: number;
  width: number;
  height: number;
};

export type EditorDocument = Awaited<ReturnType<typeof seedEditorDocument>>;

export const signatureAt = (positionY: number): FieldDraft => ({
  type: FieldType.SIGNATURE,
  positionY,
});

/**
 * A draft of one file for tests, with one signer per list of fields. The fields are saved through the editor's own
 * mutation, so they get the defaults it gives them.
 */
export const seedEditorDocument = async (
  fieldsPerSigner: Array<Array<FieldDraft>> = [[signatureAt(5)]],
) => {
  const { user: owner, team } = await seedUser();
  const { id: envelopeId } = await seedBlankDocument(owner, team.id);

  const item = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
    }),
    "envelope item",
  );

  const signers = await db
    .insert(recipients)
    .values(
      fieldsPerSigner.map((_fields, index) => ({
        envelopeId,
        email: seedTestEmail(),
        name: `Signer ${index + 1}`,
        token: nanoid(),
        signingOrder: index + 1,
      })),
    )
    .returning();

  const document = { owner, team, envelopeId, item, signers };

  assertAccepted(
    await saveFields(
      document,
      fieldsPerSigner.flatMap((drafts, index) =>
        drafts.map((draft) => newField(document, draft, index)),
      ),
    ),
  );

  return document;
};

/** Adds a file with the same contents as the document's first one. */
export const addEnvelopeItem = async (envelopeId: string, order: number) => {
  const { documentData } = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, envelopeId),
      with: {
        documentData: true,
      },
    }),
    "envelope item",
  );

  const [copy] = await db
    .insert(documentDatas)
    .values({
      data: documentData.data,
      initialData: documentData.initialData,
    })
    .returning();

  const [item] = await db
    .insert(envelopeItems)
    .values({
      id: prefixedId("envelope_item"),
      title: `File ${order}`,
      documentDataId: copy.id,
      order,
      envelopeId,
    })
    .returning();

  return item;
};

/** A field as the editor sends it when it is placed, for the signer at `signerIndex`. */
export const newField = (
  { item, signers }: Pick<EditorDocument, "item" | "signers">,
  draft: FieldDraft,
  signerIndex = 0,
): FieldInput => ({
  envelopeItemId: item.id,
  recipientId: signers[signerIndex].id,
  page: 1,
  positionX: 5,
  width: 20,
  height: 5,
  ...draft,
});

/** A stored field as the editor sends it back on every save. */
export const toFieldInput = (field: Field): FieldInput => ({
  id: field.id,
  envelopeItemId: field.envelopeItemId,
  recipientId: field.recipientId,
  type: field.type,
  page: field.page,
  positionX: Number(field.positionX),
  positionY: Number(field.positionY),
  width: Number(field.width),
  height: Number(field.height),
  fieldMeta: field.fieldMeta ?? undefined,
  groupId: field.groupId,
  externalId: field.externalId,
});

/** Saves the document's whole list of fields, as its owner unless `userId` says otherwise. */
export const saveFields = async (
  { owner, team, envelopeId }: Pick<EditorDocument, "owner" | "team" | "envelopeId">,
  fieldInputs: Array<FieldInput>,
  userId: number | null = owner.id,
) =>
  await callFateAs(userId, {
    kind: "mutation",
    name: "envelope.setFields",
    input: {
      teamId: team.id,
      envelopeId,
      envelopeType: "DOCUMENT",
      fields: fieldInputs,
    },
    select: ["id", "fields.id"],
  });

export const findFields = async (envelopeId: string) =>
  await db.query.fields.findMany({
    where: eq(fields.envelopeId, envelopeId),
    orderBy: asc(fields.id),
  });

export const fieldNamed = <T extends { externalId: string | null }>(
  storedFields: Array<T>,
  externalId: string,
) =>
  assertFound(
    storedFields.find((field) => field.externalId === externalId),
    `field ${externalId}`,
  );

export const sendEditorDocument = async ({ owner, team, envelopeId }: EditorDocument) =>
  await callFateAs(owner.id, {
    kind: "mutation",
    name: "envelope.distribute",
    input: {
      teamId: team.id,
      envelopeId,
    },
    select: ["id"],
  });

export const assertAccepted = (result: FateResult) => {
  if (!result.ok) {
    throw new Error(`${result.error.code}: ${result.error.message}`);
  }
};

/** What the signing page's `field` route does with a valid body. */
export const signField = async (
  token: string,
  fieldId: string,
  fieldValue: TSignEnvelopeFieldRequest["fieldValue"],
) =>
  await signEnvelopeField({
    token,
    fieldId,
    fieldValue,
    requestMetadata: {},
  });

/** What the signing page's `complete` route does with a valid body. */
export const completeSigning = async (token: string, envelopeId: string) =>
  await completeRecipientSigning({
    token,
    envelopeId,
    requestMetadata: {},
  });

/**
 * A sent document where the first signer has signed and the second, with two signature fields, has not acted. The
 * first also has an access auth requirement, which the editor never sends back.
 */
export const seedPartlySignedDocument = async () => {
  const document = await seedEditorDocument([[signatureAt(5)], [signatureAt(20), signatureAt(35)]]);
  const [signed, unsigned] = document.signers;

  assertAccepted(await sendEditorDocument(document));

  const stored = await findFields(document.envelopeId);
  const signedField = assertFound(
    stored.find((field) => field.recipientId === signed.id),
    "signature field",
  );

  await signField(signed.token, signedField.id, {
    type: FieldType.SIGNATURE,
    value: "Signature",
  });
  await completeSigning(signed.token, document.envelopeId);
  await db
    .update(recipients)
    .set({
      authOptions: createRecipientAuthOptions({
        accessAuth: ["ACCOUNT"],
        actionAuth: [],
      }),
    })
    .where(eq(recipients.id, signed.id));

  return { ...document, signed, unsigned, signedField };
};
