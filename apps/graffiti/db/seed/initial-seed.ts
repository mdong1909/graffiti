import fs from "node:fs";

import { isBase64Image } from "@graffiti/shared/constants/signatures.ts";
import { generateDatabaseId, nanoid, prefixedId } from "@graffiti/shared/id.ts";
import {
  DocumentSource,
  DocumentStatus,
  EnvelopeType,
  ReadStatus,
  SendStatus,
  SigningStatus,
  TeamMemberRole,
} from "@graffiti/shared/records/enums.ts";
import type { Team, User } from "@graffiti/shared/records/rows.ts";
import { DataContentType } from "@graffiti/shared/types/data-content-meta.ts";
import { ZEnvelopeContentMetaSchema } from "@graffiti/shared/types/envelope-content-meta.ts";
import { FIELD_META_DEFAULT_VALUES } from "@graffiti/shared/types/field-meta.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import {
  CONTENT_ALIGNMENT_LOGO_PNG,
  CONTENT_ALIGNMENT_TEST_CONTENTS,
  getContentAlignmentCell,
} from "@graffiti/testing/constants/content-alignment-pdf";
import { ALIGNMENT_TEST_FIELDS } from "@graffiti/testing/constants/field-alignment-pdf";
import { FIELD_GROUPS_TEST_FIELDS } from "@graffiti/testing/constants/field-groups-pdf";
import { FIELD_META_TEST_FIELDS } from "@graffiti/testing/constants/field-meta-pdf";
import { OVERFLOW_TEST_FIELDS } from "@graffiti/testing/constants/field-overflow-pdf";
import { eq } from "drizzle-orm";

import { db } from "../client";
import { setUpEstate } from "../estate";
import type * as JsonTypes from "../json-types";
import {
  dataContents,
  documentDatas,
  documentMetas,
  envelopeContents,
  envelopeItems,
  envelopes,
  fields,
  recipients,
  signatures,
  users,
} from "../schema/index";
import { seedPendingDocument } from "./documents";
import { seedItemFile } from "./files";
import { insertSeedPassword } from "./insert-user";
import { repoPath } from "./repo-path";
import { SEED_LOGO_KEY, seedStorageKey } from "./storage-objects";
import { seedTeamMembers } from "./teams";
import { assertFound } from "./utils";

type SeedFieldInput = {
  type: (typeof fields.$inferInsert)["type"];
  page: number;
  positionX: number;
  positionY: number;
  width: number;
  height: number;
  fieldMeta?: Partial<JsonTypes.FieldMeta> | object | null;
  groupId?: string | null;
  externalId?: string | null;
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

// The logo skips upload normalization, which needs the Images binding, and is stored as-is. `content-alignment-logo.png` is already the normalized PNG of these sizes.
const insertSeedLogoDataContent = async () => {
  const [created] = await db
    .insert(dataContents)
    .values({
      id: generateDatabaseId("data"),
      data: SEED_LOGO_KEY,
      metadata: {
        type: DataContentType.IMAGE,
        width: 2048,
        height: 292,
        mimeType: "image/png",
        fileName: "logo.png",
        fileSize: CONTENT_ALIGNMENT_LOGO_PNG.byteLength,
      },
    })
    .returning();

  return created.id;
};

const getRecipientStatuses = (status: DocumentStatus) => ({
  sendStatus: status === "DRAFT" ? SendStatus.NOT_SENT : SendStatus.SENT,
  signingStatus: status === "COMPLETED" ? SigningStatus.SIGNED : SigningStatus.NOT_SIGNED,
  readStatus: status !== "DRAFT" ? ReadStatus.OPENED : ReadStatus.NOT_OPENED,
});

const createSeedEnvelope = async ({
  title,
  type,
  status,
  userId,
  teamId,
  source,
  items,
  recipient,
}: {
  title: string;
  type: EnvelopeType;
  status: DocumentStatus;
  userId: number;
  teamId: number;
  source: DocumentSource;
  items: Array<{ title: string; documentData: { id: string; initialData: string } }>;
  recipient: { name: string; email: string };
}) => {
  const [documentMeta] = await db.insert(documentMetas).values({}).returning();

  const [envelope] = await db
    .insert(envelopes)
    .values({
      id: prefixedId("envelope"),
      signatureLevel: SignatureLevel.SES,
      type,
      documentMetaId: documentMeta.id,
      source,
      title,
      status,
      userId,
      teamId,
    })
    .returning();

  const createdItems = await db
    .insert(envelopeItems)
    .values(
      await Promise.all(
        items.map(async (item, index) => ({
          id: prefixedId("envelope_item"),
          envelopeId: envelope.id,
          title: item.title,
          documentDataId: item.documentData.id,
          order: index + 1,
          fileId: await seedItemFile({
            teamId,
            uploadedById: userId,
            name: item.title,
            storageKey: item.documentData.initialData,
          }),
        })),
      ),
    )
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

  return { envelope, items: createdItems, recipient: createdRecipient };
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
      groupId: field.groupId,
      externalId: field.externalId,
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
  team: Pick<Team, "id">;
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
      type: EnvelopeType.DOCUMENT,
      source: DocumentSource.DOCUMENT,
      title,
      documentMetaId: documentMeta.id,
      userId: owner.user.id,
      teamId: owner.team.id,
    })
    .returning();

  await db.insert(envelopeItems).values({
    id: prefixedId("envelope_item"),
    envelopeId: envelope.id,
    title,
    documentDataId: documentData.id,
    order: 1,
    fileId: await seedItemFile({
      teamId: owner.team.id,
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

  const [agent] = await seedTeamMembers({
    teamId: estate.id,
    members: [
      {
        name: "Example User",
        email: "example@graffiti.test",
        role: TeamMemberRole.AGENT,
      },
      {
        name: "Council User",
        email: "council@graffiti.test",
        role: TeamMemberRole.COUNCIL,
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
      teamId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedOverflowTestDocument({
      userId: adminUser.user.id,
      teamId: adminUser.team.id,
      recipientName: adminUser.user.name || "",
      recipientEmail: adminUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedAlignmentTestDocument({
      userId: exampleUser.user.id,
      teamId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedAlignmentTestDocument({
      userId: exampleUser.user.id,
      teamId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      insertFields: true,
      status: DocumentStatus.PENDING,
    }),
    seedContentAlignmentTestDocument({
      userId: exampleUser.user.id,
      teamId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      status: DocumentStatus.DRAFT,
    }),
    seedAlignmentTestDocument({
      userId: adminUser.user.id,
      teamId: adminUser.team.id,
      recipientName: adminUser.user.name || "",
      recipientEmail: adminUser.user.email,
      insertFields: false,
      status: DocumentStatus.DRAFT,
    }),
    seedAlignmentTestDocument({
      userId: adminUser.user.id,
      teamId: adminUser.team.id,
      recipientName: adminUser.user.name || "",
      recipientEmail: adminUser.user.email,
      insertFields: true,
      status: DocumentStatus.PENDING,
    }),
    seedFieldGroupsTestDocument({
      userId: exampleUser.user.id,
      teamId: exampleUser.team.id,
      recipientName: exampleUser.user.name || "",
      recipientEmail: exampleUser.user.email,
      status: DocumentStatus.DRAFT,
    }),
    seedFieldGroupsTestDocument({
      userId: adminUser.user.id,
      teamId: adminUser.team.id,
      recipientName: adminUser.user.name || "",
      recipientEmail: adminUser.user.email,
      status: DocumentStatus.DRAFT,
    }),
  ]);
};

/**
 * Seeds `assets/field-groups.pdf` with every grouped field test case attached to one
 * recipient. Used to try field groups in the editor and signing page.
 */
export const seedFieldGroupsTestDocument = async ({
  userId,
  teamId,
  recipientName,
  recipientEmail,
  status,
  type = EnvelopeType.DOCUMENT,
}: {
  userId: number;
  teamId: number;
  recipientName: string;
  recipientEmail: string;
  status: DocumentStatus;
  type?: EnvelopeType;
}) => {
  const fieldGroupsPdf = fs.readFileSync(repoPath("assets/field-groups.pdf")).toString("base64");

  const documentData = await createDocumentData({ documentData: fieldGroupsPdf });

  const { envelope, items, recipient } = await createSeedEnvelope({
    title: "Field Groups Test",
    type,
    status,
    userId,
    teamId,
    source: type === EnvelopeType.DOCUMENT ? DocumentSource.DOCUMENT : DocumentSource.TEMPLATE,
    items: [{ title: "field-groups", documentData }],
    recipient: { name: recipientName, email: recipientEmail },
  });

  await Promise.all(
    FIELD_GROUPS_TEST_FIELDS.map(async (field) => {
      // The seed bypasses API validation, so fill in the defaults the API would apply.
      const fieldMeta = {
        ...FIELD_META_DEFAULT_VALUES[field.type],
        ...field.fieldMeta,
      };

      await insertSeedField({
        field,
        recipientId: recipient.id,
        envelopeItemId: items[0].id,
        envelopeId: envelope.id,
        customText: "",
        inserted: false,
        // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Seed fixtures bypass validation; the defaults above give each type its full meta.
        fieldMeta: fieldMeta as JsonTypes.FieldMeta,
      });
    }),
  );

  return await findEnvelopeWith(envelope.id, { fields: true });
};

export const seedAlignmentTestDocument = async ({
  userId,
  teamId,
  title = "Envelope Full Field Test",
  recipientName,
  recipientEmail,
  insertFields,
  status,
  type = EnvelopeType.DOCUMENT,
}: {
  userId: number;
  teamId: number;
  title?: string;
  recipientName: string;
  recipientEmail: string;
  insertFields: boolean;
  status: DocumentStatus;
  type?: EnvelopeType;
}) => {
  const alignmentPdf = fs
    .readFileSync(repoPath("assets/field-font-alignment.pdf"))
    .toString("base64");

  const fieldMetaPdf = fs.readFileSync(repoPath("assets/field-meta.pdf")).toString("base64");

  const alignmentDocumentData = await createDocumentData({ documentData: alignmentPdf });
  const fieldMetaDocumentData = await createDocumentData({ documentData: fieldMetaPdf });

  const { envelope, items, recipient } = await createSeedEnvelope({
    title,
    type,
    status,
    userId,
    teamId,
    source: DocumentSource.DOCUMENT,
    items: [
      { title: `alignment-pdf`, documentData: alignmentDocumentData },
      { title: `field-meta-pdf`, documentData: fieldMetaDocumentData },
    ],
    recipient: { name: recipientName, email: recipientEmail },
  });

  const envelopeItemAlignmentItem = items.find((item) => item.order === 1)?.id;
  const envelopeItemFieldMetaItem = items.find((item) => item.order === 2)?.id;

  if (!envelopeItemAlignmentItem || !envelopeItemFieldMetaItem) {
    throw new Error("Envelope item not found");
  }

  const insertGroup = async (testFields: ReadonlyArray<SeedFieldInput>, envelopeItemId: string) => {
    await Promise.all(
      testFields.map(async (field) => {
        await insertSeedField({
          field,
          recipientId: recipient.id,
          envelopeItemId,
          envelopeId: envelope.id,
          customText: insertFields ? (field.customText ?? "") : "",
          inserted:
            insertFields &&
            ((!(field.fieldMeta && "readOnly" in field.fieldMeta && field.fieldMeta.readOnly) &&
              Boolean(field.customText)) ||
              field.type === "SIGNATURE"),
          insertSignature: insertFields,
        });
      }),
    );
  };

  await insertGroup(ALIGNMENT_TEST_FIELDS, envelopeItemAlignmentItem);
  await insertGroup(FIELD_META_TEST_FIELDS, envelopeItemFieldMetaItem);

  return await findEnvelopeWith(envelope.id, { envelopeItems: true });
};

/** The single signature field exists so the document can be signed and sealed. */
export const seedContentAlignmentTestDocument = async ({
  userId,
  teamId,
  title = "Envelope Content Alignment Test",
  recipientName,
  recipientEmail,
  status,
  type = EnvelopeType.DOCUMENT,
}: {
  userId: number;
  teamId: number;
  title?: string;
  recipientName: string;
  recipientEmail: string;
  status: DocumentStatus;
  type?: EnvelopeType;
}) => {
  const contentAlignmentPdf = fs
    .readFileSync(repoPath("assets/content-alignment.pdf"))
    .toString("base64");

  const documentData = await createDocumentData({ documentData: contentAlignmentPdf });

  const { envelope, items, recipient } = await createSeedEnvelope({
    title,
    type,
    status,
    userId,
    teamId,
    source: DocumentSource.DOCUMENT,
    items: [{ title: "content-alignment-pdf", documentData }],
    recipient: { name: recipientName, email: recipientEmail },
  });

  const envelopeItemId = items[0].id;

  const cell = getContentAlignmentCell(6, 0);

  await db.insert(fields).values({
    type: "SIGNATURE",
    fieldMeta: { type: "signature", overflow: "auto" },
    page: 1,
    ...cell,
    positionX: String(cell.positionX),
    positionY: String(cell.positionY),
    width: String(cell.width),
    height: String(cell.height),
    recipientId: recipient.id,
    envelopeItemId,
    envelopeId: envelope.id,
    customText: "",
    inserted: false,
  });

  // Contents sharing a zIndex are stacked by id, so sorted ids make the fixture's
  // listed order the stacking order and keep the equal zIndex case deterministic.
  const contentIds = CONTENT_ALIGNMENT_TEST_CONTENTS.map(() =>
    prefixedId("envelope_content"),
  ).sort();

  for (const [index, content] of CONTENT_ALIGNMENT_TEST_CONTENTS.entries()) {
    let dataContentId: string | null = null;

    if (content.image === "logo") {
      dataContentId = await insertSeedLogoDataContent();
    }

    await db.insert(envelopeContents).values({
      id: contentIds[index],
      envelopeId: envelope.id,
      envelopeItemId,
      contentMeta: ZEnvelopeContentMetaSchema.parse(content.contentMeta),
      dataContentId,
    });
  }

  return await findEnvelopeWith(envelope.id, { envelopeItems: true });
};

export const seedOverflowTestDocument = async ({
  userId,
  teamId,
  recipientName,
  recipientEmail,
  insertFields,
  status,
}: {
  userId: number;
  teamId: number;
  recipientName: string;
  recipientEmail: string;
  insertFields: boolean;
  status: DocumentStatus;
}) => {
  const overflowPdf = fs.readFileSync(repoPath("assets/field-overflow.pdf")).toString("base64");

  const overflowDocumentData = await createDocumentData({ documentData: overflowPdf });

  const { envelope, items, recipient } = await createSeedEnvelope({
    title: "Overflow Test",
    type: EnvelopeType.DOCUMENT,
    status,
    userId,
    teamId,
    source: DocumentSource.DOCUMENT,
    items: [{ title: "field-overflow", documentData: overflowDocumentData }],
    recipient: { name: recipientName, email: recipientEmail },
  });

  const envelopeItemId = items.find((item) => item.order === 1)?.id;

  if (!envelopeItemId) {
    throw new Error("Envelope item not found");
  }

  await Promise.all(
    OVERFLOW_TEST_FIELDS.map(async (field) => {
      // Use seedFieldMeta (full meta with all defaults) instead of fieldMeta
      // (minimal meta for API testing) since the seed bypasses API validation.
      const { fieldMeta: _fieldMeta, seedFieldMeta, ...fieldData } = field;

      await insertSeedField({
        field: fieldData,
        fieldMeta: seedFieldMeta,
        recipientId: recipient.id,
        envelopeItemId,
        envelopeId: envelope.id,
        customText: insertFields ? (field.customText ?? "") : "",
        inserted:
          insertFields &&
          ((!seedFieldMeta?.readOnly && Boolean(field.customText)) || field.type === "SIGNATURE"),
        insertSignature: insertFields,
      });
    }),
  );

  return await findEnvelopeWith(envelope.id, { envelopeItems: true });
};
