import fs from "node:fs";

import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { nanoid, prefixedId } from "@graffiti/shared/id.ts";
import {
  DocumentStatus,
  ReadStatus,
  SendStatus,
  SigningStatus,
  EstateMemberRole,
} from "@graffiti/shared/records/enums.ts";
import type { Estate, User } from "@graffiti/shared/records/rows.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { ALIGNMENT_TEST_FIELDS } from "@graffiti/testing/constants/field-alignment-pdf";
import { OVERFLOW_TEST_FIELDS } from "@graffiti/testing/constants/field-overflow-pdf";
import { eq } from "drizzle-orm";

import { db } from "../client";
import { setUpEstate } from "../estate";
import type * as JsonTypes from "../json-types";
import {
  documentDatas,
  documentMetas,
  envelopeItems,
  envelopes,
  fields,
  recipients,
  signatures,
  users,
} from "../schema/index";
import { seedPendingDocument } from "./documents";
import { seedEquipment } from "./equipment";
import { seedItemFile } from "./files";
import { insertSeedPassword } from "./insert-user";
import { seedMap, seedMapEquipment } from "./maps";
import { repoPath } from "./repo-path";
import { seedStorageKey } from "./storage-objects";
import { seedTeamMembers } from "./teams";
import { assertFound } from "./utils";
import { seedVendors } from "./vendors";

type SeedFieldInput = {
  type: (typeof fields.$inferInsert)["type"];
  page: number;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fieldMeta?: Partial<JsonTypes.FieldMeta> | object | null;
  customText?: string;
  signature?: string | null;
};

const createDocumentData = async ({ documentData }: { documentData: string }) => {
  const [created] = await db
    .insert(documentDatas)
    .values({
      data: seedStorageKey(documentData),
      initialData: seedStorageKey(documentData),
    })
    .returning();

  return created;
};

const getRecipientStatuses = (status: DocumentStatus) => ({
  sendStatus: status === "DRAFT" ? SendStatus.NOT_SENT : SendStatus.SENT,
  signingStatus: status === "COMPLETED" ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
  readStatus: status !== "DRAFT" ? ReadStatus.OPENED : ReadStatus.NOT_OPENED,
});

const createSeedEnvelope = async ({
  title,
  status,
  userId,
  estateId,
  item,
  recipient,
}: {
  title: string;
  status: DocumentStatus;
  userId: number;
  estateId: number;
  item: { title: string; documentData: { id: string; initialData: string } };
  recipient: { name: string; email: string };
}) => {
  const [documentMeta] = await db.insert(documentMetas).values({}).returning();

  const [envelope] = await db
    .insert(envelopes)
    .values({
      id: prefixedId("envelope"),
      signatureLevel: SignatureLevel.SES,
      documentMetaId: documentMeta.id,
      title,
      status,
      userId,
      estateId,
    })
    .returning();

  const [envelopeItem] = await db
    .insert(envelopeItems)
    .values({
      id: prefixedId("envelope_item"),
      envelopeId: envelope.id,
      title: item.title,
      documentDataId: item.documentData.id,
      fileId: await seedItemFile({
        estateId,
        uploadedById: userId,
        name: item.title,
        storageKey: item.documentData.initialData,
      }),
    })
    .returning();

  const [createdRecipient] = await db
    .insert(recipients)
    .values({
      envelopeId: envelope.id,
      name: recipient.name,
      email: recipient.email,
      token: nanoid(),
      signingOrder: 1,
      ...getRecipientStatuses(status),
    })
    .returning();

  return { envelope, envelopeItem, recipient: createdRecipient };
};

const insertSeedField = async ({
  field,
  recipientId,
  envelopeItemId,
  envelopeId,
  customText,
  inserted,
  fieldMeta,
  insertSignature = false,
}: {
  field: SeedFieldInput;
  recipientId: number;
  envelopeItemId: string;
  envelopeId: string;
  customText: string;
  inserted: boolean;
  fieldMeta?: (typeof fields.$inferInsert)["fieldMeta"];
  insertSignature?: boolean;
}) => {
  const [created] = await db
    .insert(fields)
    .values({
      type: field.type,
      page: field.page,
      positionX: String(field.positionX),
      positionY: String(field.positionY),
      width: String(field.width),
      height: String(field.height),
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Seed fixtures bypass validation and carry partial meta.
      fieldMeta: (fieldMeta ?? field.fieldMeta) as JsonTypes.FieldMeta | undefined,
      recipientId,
      envelopeItemId,
      envelopeId,
      customText,
      inserted,
    })
    .returning();

  if (insertSignature && field.signature) {
    await db.insert(signatures).values({
      fieldId: created.id,
      recipientId,
      signatureImageAsBase64: isBase64Image(field.signature) ? field.signature : null,
      typedSignature: isBase64Image(field.signature) ? null : field.signature,
    });
  }
};

const findEnvelopeWith = async (
  envelopeId: string,
  relations: { fields?: true; envelopeItems?: true },
) =>
  assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        recipients: true,
        ...relations,
      },
    }),
    "envelope",
  );

type SeedPerson = {
  user: User;
  team: Pick<Estate, "id">;
};

const insertExampleEnvelope = async ({
  title,
  examplePdf,
  owner,
  recipientUser,
}: {
  title: string;
  examplePdf: string;
  owner: SeedPerson;
  recipientUser: SeedPerson;
}) => {
  const documentData = await createDocumentData({ documentData: examplePdf });

  const [documentMeta] = await db.insert(documentMetas).values({}).returning();

  const [envelope] = await db
    .insert(envelopes)
    .values({
      id: prefixedId("envelope"),
      signatureLevel: SignatureLevel.SES,
      title,
      documentMetaId: documentMeta.id,
      userId: owner.user.id,
      estateId: owner.team.id,
    })
    .returning();

  await db.insert(envelopeItems).values({
    id: prefixedId("envelope_item"),
    envelopeId: envelope.id,
    title,
    documentDataId: documentData.id,
    fileId: await seedItemFile({
      estateId: owner.team.id,
      uploadedById: owner.user.id,
      name: title,
      storageKey: documentData.initialData,
    }),
  });

  await db.insert(recipients).values({
    envelopeId: envelope.id,
    name: String(recipientUser.user.name),
    email: recipientUser.user.email,
    token: Math.random().toString(36).slice(2, 9),
    signingOrder: 1,
  });
};

export const seedDatabase = async () => {
  const examplePdf = fs.readFileSync(repoPath("assets/example.pdf")).toString("base64");

  const exampleUserExists = await db.query.users.findFirst({
    where: eq(users.email, "example@graffiti.test"),
  });

  const adminUserExists = await db.query.users.findFirst({
    where: eq(users.email, "admin@graffiti.test"),
  });

  if (exampleUserExists || adminUserExists) {
    return;
  }

  const { estate, owner } = await setUpEstate({
    name: "Harbour View",
    url: "estate",
    admin: {
      name: "Admin User",
      email: "admin@graffiti.test",
    },
  });

  await db.transaction(
    async (tx) =>
      await insertSeedPassword(tx, {
        userId: owner.id,
        password: "password",
      }),
  );

  await seedMap(owner.id);
  await seedEquipment(owner.id, estate.id);
  await seedMapEquipment(owner.id, estate.id);
  await seedVendors(owner.id, estate.id);

  const [agent] = await seedTeamMembers({
    estateId: estate.id,
    members: [
      {
        name: "Example User",
        email: "example@graffiti.test",
        role: EstateMemberRole.AGENT,
      },
      {
        name: "Council User",
        email: "council@graffiti.test",
        role: EstateMemberRole.COUNCIL,
      },
    ],
  });

  const adminUser = {
    user: owner,
    team: estate,
  };

  const exampleUser = {
    user: agent,
    team: estate,
  };

  for (let i = 1; i <= 4; i++) {
    await insertExampleEnvelope({
      title: `Example Document ${i}`,
      examplePdf,
      owner: exampleUser,
      recipientUser: adminUser,
    });
  }

  for (let i = 1; i <= 4; i++) {
    await insertExampleEnvelope({
      title: `Document ${i}`,
      examplePdf,
      owner: adminUser,
      recipientUser: exampleUser,
    });
  }

  await seedPendingDocument(exampleUser.user, exampleUser.team.id, [adminUser.user], {
    key: "example-pending",
    createDocumentOptions: {
      title: "Pending Document",
    },
  });

  await seedPendingDocument(adminUser.user, adminUser.team.id, [exampleUser.user], {
    key: "admin-pending",
    createDocumentOptions: {
      title: "Pending Document",
    },
  });

  await Promise.all([
    seedOverflowTestDocument({
      userId: exampleUser.user.id,
      estateId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedOverflowTestDocument({
      userId: adminUser.user.id,
      estateId: adminUser.team.id,
      recipientName: adminUser.user.name || "",
      recipientEmail: adminUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedAlignmentTestDocument({
      userId: exampleUser.user.id,
      estateId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedAlignmentTestDocument({
      userId: exampleUser.user.id,
      estateId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      insertFields: true,
      status: DocumentStatus.PENDING,
    }),
    seedAlignmentTestDocument({
      userId: adminUser.user.id,
      estateId: adminUser.team.id,
      recipientName: adminUser.user.name || "",
      recipientEmail: adminUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedAlignmentTestDocument({
      userId: adminUser.user.id,
      estateId: adminUser.team.id,
      recipientName: adminUser.user.name || "",
      recipientEmail: adminUser.user.email,
      insertFields: true,
      status: DocumentStatus.PENDING,
    }),
  ]);
};

const seedAlignmentTestDocument = async ({
  userId,
  estateId,
  title = "Envelope Full Field Test",
  recipientName,
  recipientEmail,
  insertFields,
  status,
}: {
  userId: number;
  estateId: number;
  title?: string;
  recipientName: string;
  recipientEmail: string;
  insertFields: boolean;
  status: DocumentStatus;
}) => {
  const documentData = await createDocumentData({
    documentData: fs.readFileSync(repoPath("assets/field-font-alignment.pdf")).toString("base64"),
  });

  const { envelope, envelopeItem, recipient } = await createSeedEnvelope({
    title,
    status,
    userId,
    estateId,
    item: { title: "alignment-pdf", documentData },
    recipient: { name: recipientName, email: recipientEmail },
  });

  await Promise.all(
    ALIGNMENT_TEST_FIELDS.map(async (field) => {
      await insertSeedField({
        field,
        recipientId: recipient.id,
        envelopeItemId: envelopeItem.id,
        envelopeId: envelope.id,
        customText: insertFields ? (field.customText ?? "") : "",
        inserted: insertFields && (Boolean(field.customText) || field.type === "SIGNATURE"),
        insertSignature: insertFields,
      });
    }),
  );

  return await findEnvelopeWith(envelope.id, { envelopeItems: true });
};

const seedOverflowTestDocument = async ({
  userId,
  estateId,
  recipientName,
  recipientEmail,
  insertFields,
  status,
}: {
  userId: number;
  estateId: number;
  recipientName: string;
  recipientEmail: string;
  insertFields: boolean;
  status: DocumentStatus;
}) => {
  const overflowPdf = fs.readFileSync(repoPath("assets/field-overflow.pdf")).toString("base64");

  const overflowDocumentData = await createDocumentData({ documentData: overflowPdf });

  const { envelope, envelopeItem, recipient } = await createSeedEnvelope({
    title: "Overflow Test",
    status,
    userId,
    estateId,
    item: { title: "field-overflow", documentData: overflowDocumentData },
    recipient: { name: recipientName, email: recipientEmail },
  });

  await Promise.all(
    OVERFLOW_TEST_FIELDS.map(async (field) => {
      await insertSeedField({
        field,
        recipientId: recipient.id,
        envelopeItemId: envelopeItem.id,
        envelopeId: envelope.id,
        customText: insertFields ? (field.customText ?? "") : "",
        inserted: insertFields && (Boolean(field.customText) || field.type === "SIGNATURE"),
        insertSignature: insertFields,
      });
    }),
  );

  return await findEnvelopeWith(envelope.id, { envelopeItems: true });
};
