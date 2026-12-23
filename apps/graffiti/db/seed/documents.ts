import fs from "node:fs";

import { prefixedId } from "@graffiti/shared/id.ts";
import {
  DocumentSource,
  DocumentStatus,
  EnvelopeType,
  FieldType,
  ReadStatus,
  SendStatus,
  SigningStatus,
} from "@graffiti/shared/records/enums.ts";
import type { Team, User } from "@graffiti/shared/records/rows.ts";
import {
  FIELD_CHECKBOX_META_DEFAULT_VALUES,
  FIELD_DATE_META_DEFAULT_VALUES,
  FIELD_DROPDOWN_META_DEFAULT_VALUES,
  FIELD_EMAIL_META_DEFAULT_VALUES,
  FIELD_INITIALS_META_DEFAULT_VALUES,
  FIELD_NAME_META_DEFAULT_VALUES,
  FIELD_NUMBER_META_DEFAULT_VALUES,
  FIELD_RADIO_META_DEFAULT_VALUES,
  FIELD_SIGNATURE_META_DEFAULT_VALUES,
  FIELD_TEXT_META_DEFAULT_VALUES,
} from "@graffiti/shared/types/field-meta.ts";
import { SignatureLevel } from "@graffiti/shared/types/signature-level.ts";
import { asc, eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { match } from "ts-pattern";

import { createEnvelope } from "../../src/tools/esignature/documents/create-envelope.server";
import { db } from "../client";
import {
  documentDatas,
  documentMetas,
  envelopeItems,
  envelopes,
  fields,
  files,
  recipients as recipientsTable,
  teams,
} from "../schema/index";
import { seedItemFile } from "./files";
import { repoPath } from "./repo-path";
import { seedStorageKey } from "./storage-objects";
import { seedTeam } from "./teams";
import { seedUser } from "./users";
import { assertFound } from "./utils";

const examplePdf = fs.readFileSync(repoPath("assets/example.pdf")).toString("base64");

type DocumentToSeed = {
  sender: User;
  teamId: number;
  recipients: Array<User | string>;
  type: DocumentStatus;
  documentOptions?: Partial<typeof envelopes.$inferInsert>;
};

type CreateDocumentOptions = {
  key?: string | number;
  createDocumentOptions?: Partial<typeof envelopes.$inferInsert>;
};

type SeedRecipientState = {
  readStatus: ReadStatus;
  sendStatus: SendStatus;
  signingStatus: SigningStatus;
  signedAt?: Date;
  fieldInserted: boolean;
  fieldWidth?: string;
};

const NOT_SENT_STATE = {
  readStatus: ReadStatus.NOT_OPENED,
  sendStatus: SendStatus.NOT_SENT,
  signingStatus: SigningStatus.NOT_SIGNED,
  signedAt: new Date(),
  fieldInserted: false,
} satisfies SeedRecipientState;

const getRecipientIdentity = (recipient: User | string) => ({
  email: typeof recipient === "string" ? recipient : recipient.email,
  name: typeof recipient === "string" ? recipient : (recipient.name ?? ""),
});

const insertDocumentData = async () => {
  const [documentData] = await db
    .insert(documentDatas)
    .values({
      data: seedStorageKey(examplePdf),
      initialData: seedStorageKey(examplePdf),
    })
    .returning();

  return documentData;
};

const insertEnvelopeWithItem = async ({
  ownerId,
  teamId,
  title,
  status,
  completedAt,
  overrides = {},
}: {
  ownerId: number;
  teamId: number;
  title: string;
  status: DocumentStatus;
  completedAt?: Date;
  overrides?: Partial<typeof envelopes.$inferInsert>;
}) => {
  const documentData = await insertDocumentData();

  const [documentMeta] = await db.insert(documentMetas).values({}).returning();

  const [envelope] = await db
    .insert(envelopes)
    .values({
      id: prefixedId("envelope"),
      signatureLevel: SignatureLevel.SES,
      type: EnvelopeType.DOCUMENT,
      documentMetaId: documentMeta.id,
      source: DocumentSource.DOCUMENT,
      teamId,
      title,
      status,
      completedAt,
      userId: ownerId,
      ...overrides,
    })
    .returning();

  const fileId = await seedItemFile({
    teamId,
    uploadedById: envelope.userId,
    name: envelope.title,
    storageKey: documentData.initialData,
  });

  if (status === DocumentStatus.COMPLETED) {
    await db
      .update(files)
      .set({
        signedAt: completedAt ?? new Date(),
      })
      .where(eq(files.id, fileId));
  }

  const [envelopeItem] = await db
    .insert(envelopeItems)
    .values({
      id: prefixedId("envelope_item"),
      envelopeId: envelope.id,
      title,
      documentDataId: documentData.id,
      order: 1,
      fileId,
    })
    .returning();

  return { envelope, envelopeItem, documentData };
};

const insertSeedRecipient = async ({
  envelopeId,
  envelopeItemId,
  recipient,
  signingOrder,
  state,
  fieldSize = "1",
  overrides = {},
}: {
  envelopeId: string;
  envelopeItemId: string | null;
  recipient: User | string;
  signingOrder: number;
  state: Omit<SeedRecipientState, "fieldWidth"> | null;
  fieldSize?: string;
  overrides?: Partial<typeof recipientsTable.$inferInsert>;
}) => {
  const { email, name } = getRecipientIdentity(recipient);

  const [createdRecipient] = await db
    .insert(recipientsTable)
    .values({
      email,
      name,
      token: nanoid(),
      readStatus: state?.readStatus ?? ReadStatus.OPENED,
      sendStatus: state?.sendStatus ?? SendStatus.SENT,
      signingStatus: state?.signingStatus ?? SigningStatus.NOT_SIGNED,
      signedAt: state ? state.signedAt : new Date(),
      envelopeId,
      signingOrder,
      ...overrides,
    })
    .returning();

  if (state && envelopeItemId) {
    await db.insert(fields).values({
      recipientId: createdRecipient.id,
      page: 1,
      type: FieldType.NAME,
      inserted: state.fieldInserted,
      customText: name,
      positionX: "1",
      positionY: "1",
      width: fieldSize,
      height: fieldSize,
      envelopeId,
      envelopeItemId,
      fieldMeta: FIELD_NAME_META_DEFAULT_VALUES,
    });
  }

  return createdRecipient;
};

const insertOwnerSignatureRecipient = async ({
  envelopeId,
  envelopeItemId,
  owner,
}: {
  envelopeId: string;
  envelopeItemId: string;
  owner: User;
}) => {
  const [recipient] = await db
    .insert(recipientsTable)
    .values({
      email: owner.email,
      name: owner.name ?? "",
      token: nanoid(),
      readStatus: ReadStatus.OPENED,
      sendStatus: SendStatus.SENT,
      signingStatus: SigningStatus.NOT_SIGNED,
      signedAt: new Date(),
      envelopeId,
      signingOrder: 1,
    })
    .returning();

  await db.insert(fields).values({
    recipientId: recipient.id,
    page: 1,
    type: FieldType.SIGNATURE,
    inserted: false,
    customText: "",
    positionX: "1",
    positionY: "1",
    width: "5",
    height: "5",
    envelopeId,
    envelopeItemId,
    fieldMeta: FIELD_SIGNATURE_META_DEFAULT_VALUES,
  });
};

const findEnvelopeWithRecipients = async (envelopeId: string) =>
  assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      with: {
        recipients: true,
      },
    }),
    "envelope",
  );

export const seedDocuments = async (documents: Array<DocumentToSeed>) => {
  await Promise.all(
    documents.map(async (document, i) =>
      match(document.type)
        .with(DocumentStatus.DRAFT, async () =>
          seedDraftDocument(document.sender, document.teamId, document.recipients, {
            key: i,
            createDocumentOptions: document.documentOptions,
          }),
        )
        .with(DocumentStatus.PENDING, async () =>
          seedPendingDocument(document.sender, document.teamId, document.recipients, {
            key: i,
            createDocumentOptions: document.documentOptions,
          }),
        )
        .with(DocumentStatus.COMPLETED, async () =>
          seedCompletedDocument(document.sender, document.teamId, document.recipients, {
            key: i,
            createDocumentOptions: document.documentOptions,
          }),
        )
        // Ending the match returns the seeding promise for `Promise.all` to
        // wait on. Without it the match object itself is returned, and the
        // documents are still being written when this resolves.
        .otherwise(() => {
          throw new Error(`Seeding ${document.type} documents is not supported`);
        }),
    ),
  );
};

export const seedBlankDocument = async (
  owner: User,
  teamId: number,
  options: CreateDocumentOptions = {},
) => {
  const { key, createDocumentOptions = {} } = options;

  const { envelope } = await insertEnvelopeWithItem({
    ownerId: owner.id,
    teamId,
    title: `[TEST] Document ${key} - Draft`,
    status: DocumentStatus.DRAFT,
    overrides: createDocumentOptions,
  });

  return envelope;
};

const seedTeamEnvelopeWithMeta = async (
  team: Team,
  type: typeof EnvelopeType.DOCUMENT | typeof EnvelopeType.TEMPLATE,
) => {
  const documentData = await insertDocumentData();

  const teamWithOwner = assertFound(
    await db.query.teams.findFirst({
      where: eq(teams.id, team.id),
      with: {
        owner: true,
      },
    }),
    "team",
  );

  const ownerUser = teamWithOwner.owner;

  const requestMetadata = {
    auth: null,
    requestMetadata: {},
    source: "app",
  } as const;

  const envelope =
    type === EnvelopeType.DOCUMENT
      ? await createEnvelope({
          userId: ownerUser.id,
          teamId: team.id,
          data: {
            type: EnvelopeType.DOCUMENT,
            title: `[TEST] Document ${nanoid(8)} - Draft`,
            envelopeItems: [
              {
                title: `[TEST] Document ${nanoid(8)} - Draft`,
                documentDataId: documentData.id,
                file: {
                  name: "[TEST] Document",
                  storageKey: documentData.initialData,
                },
              },
            ],
          },
          requestMetadata,
        })
      : await createEnvelope({
          data: {
            type: EnvelopeType.TEMPLATE,
            title: `[TEST] Template ${nanoid(8)} - Draft`,
            envelopeItems: [
              {
                documentDataId: documentData.id,
                file: {
                  name: "[TEST] Template",
                  storageKey: documentData.initialData,
                },
              },
            ],
          },
          userId: ownerUser.id,
          teamId: team.id,
          requestMetadata,
        });

  if (type === EnvelopeType.DOCUMENT) {
    await db
      .update(envelopes)
      .set({
        status: DocumentStatus.PENDING,
      })
      .where(eq(envelopes.id, envelope.id));
  }

  await insertOwnerSignatureRecipient({
    envelopeId: envelope.id,
    envelopeItemId: envelope.envelopeItems[0].id,
    owner: ownerUser,
  });

  return await findEnvelopeWithRecipients(envelope.id);
};

export const seedTeamDocumentWithMeta = async (team: Team) =>
  seedTeamEnvelopeWithMeta(team, EnvelopeType.DOCUMENT);

export const seedTeamTemplateWithMeta = async (team: Team) =>
  seedTeamEnvelopeWithMeta(team, EnvelopeType.TEMPLATE);

export const seedDraftDocument = async (
  sender: User,
  teamId: number,
  recipients: Array<User | string>,
  options: CreateDocumentOptions = {},
) => {
  const { key, createDocumentOptions = {} } = options;

  const envelopeTitle =
    typeof createDocumentOptions.title === "string"
      ? createDocumentOptions.title
      : `[TEST] Document ${key} - Draft`;

  const { envelope, envelopeItem, documentData } = await insertEnvelopeWithItem({
    ownerId: sender.id,
    teamId,
    title: envelopeTitle,
    status: DocumentStatus.DRAFT,
    overrides: createDocumentOptions,
  });

  for (const [recipientIndex, recipient] of recipients.entries()) {
    await insertSeedRecipient({
      envelopeId: envelope.id,
      envelopeItemId: envelopeItem.id,
      recipient,
      signingOrder: recipientIndex + 1,
      state: NOT_SENT_STATE,
    });
  }

  return {
    ...envelope,
    envelopeItems: [{ ...envelopeItem, documentData }],
  };
};

export const seedPendingDocument = async (
  sender: User,
  teamId: number,
  recipients: Array<User | string>,
  options: CreateDocumentOptions = {},
) => {
  const { key, createDocumentOptions = {} } = options;

  const { envelope, envelopeItem } = await insertEnvelopeWithItem({
    ownerId: sender.id,
    teamId,
    title: `[TEST] Document ${key} - Pending`,
    status: DocumentStatus.PENDING,
    overrides: createDocumentOptions,
  });

  for (const [recipientIndex, recipient] of recipients.entries()) {
    await insertSeedRecipient({
      envelopeId: envelope.id,
      envelopeItemId: envelopeItem.id,
      recipient,
      signingOrder: recipientIndex + 1,
      state: {
        readStatus: ReadStatus.OPENED,
        sendStatus: SendStatus.SENT,
        signingStatus: SigningStatus.NOT_SIGNED,
        signedAt: new Date(),
        fieldInserted: true,
      },
    });
  }

  return assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelope.id),
      with: {
        recipients: true,
        envelopeItems: {
          with: {
            documentData: true,
          },
        },
      },
    }),
    "envelope",
  );
};

export const seedPendingDocumentNoFields = async ({
  owner,
  recipients,
  teamId,
  updateDocumentOptions,
}: {
  owner: User;
  recipients: Array<User | string>;
  teamId: number;
  updateDocumentOptions?: Partial<typeof envelopes.$inferInsert>;
}) => {
  const document = await seedBlankDocument(owner, teamId);

  for (const [recipientIndex, recipient] of recipients.entries()) {
    await insertSeedRecipient({
      envelopeId: document.id,
      envelopeItemId: null,
      recipient,
      signingOrder: recipientIndex + 1,
      state: null,
    });
  }

  const createdRecipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, document.id),
    with: {
      fields: true,
    },
  });

  let latestDocument = document;

  if (updateDocumentOptions) {
    const [updated] = await db
      .update(envelopes)
      .set(updateDocumentOptions)
      .where(eq(envelopes.id, document.id))
      .returning();

    latestDocument = updated;
  }

  return {
    document: latestDocument,
    recipients: createdRecipients,
  };
};

export const seedPendingDocumentWithFullFields = async ({
  owner,
  recipients,
  recipientsCreateOptions,
  updateDocumentOptions,
  fields: fieldTypes = [
    FieldType.DATE,
    FieldType.EMAIL,
    FieldType.NAME,
    FieldType.SIGNATURE,
    FieldType.TEXT,
  ],
  teamId,
}: {
  owner: User;
  recipients: Array<User | string>;
  recipientsCreateOptions?: Array<Partial<typeof recipientsTable.$inferInsert>>;
  updateDocumentOptions?: Partial<typeof envelopes.$inferInsert>;
  fields?: Array<FieldType>;
  teamId: number;
}) => {
  const document = await seedBlankDocument(owner, teamId);

  const firstItem = assertFound(
    await db.query.envelopeItems.findFirst({
      where: eq(envelopeItems.envelopeId, document.id),
    }),
    "envelope item",
  );

  for (const [recipientIndex, recipient] of recipients.entries()) {
    const createdRecipient = await insertSeedRecipient({
      envelopeId: document.id,
      envelopeItemId: null,
      recipient,
      signingOrder: recipientIndex + 1,
      state: null,
      overrides: recipientsCreateOptions?.[recipientIndex],
    });

    if (fieldTypes.length === 0) {
      continue;
    }

    const { name } = getRecipientIdentity(recipient);

    if (fieldTypes.length === 0) {
      continue;
    }

    await db.insert(fields).values(
      fieldTypes.map((fieldType, fieldIndex) => ({
        recipientId: createdRecipient.id,
        page: 1,
        type: fieldType,
        inserted: false,
        customText: name,
        positionX: String((recipientIndex + 1) * 5),
        positionY: String((fieldIndex + 1) * 5),
        width: "5",
        height: "5",
        envelopeId: document.id,
        envelopeItemId: firstItem.id,
        fieldMeta: match(fieldType)
          .with(FieldType.DATE, () => FIELD_DATE_META_DEFAULT_VALUES)
          .with(FieldType.EMAIL, () => FIELD_EMAIL_META_DEFAULT_VALUES)
          .with(FieldType.NAME, () => FIELD_NAME_META_DEFAULT_VALUES)
          .with(FieldType.SIGNATURE, () => FIELD_SIGNATURE_META_DEFAULT_VALUES)
          .with(FieldType.TEXT, () => FIELD_TEXT_META_DEFAULT_VALUES)
          .with(FieldType.NUMBER, () => FIELD_NUMBER_META_DEFAULT_VALUES)
          .with(FieldType.CHECKBOX, () => FIELD_CHECKBOX_META_DEFAULT_VALUES)
          .with(FieldType.RADIO, () => FIELD_RADIO_META_DEFAULT_VALUES)
          .with(FieldType.DROPDOWN, () => FIELD_DROPDOWN_META_DEFAULT_VALUES)
          .with(FieldType.INITIALS, () => FIELD_INITIALS_META_DEFAULT_VALUES)
          .with(FieldType.FREE_SIGNATURE, () => undefined)
          .exhaustive(),
      })),
    );
  }

  const createdRecipients = await db.query.recipients.findMany({
    where: eq(recipientsTable.envelopeId, document.id),
    orderBy: asc(recipientsTable.signingOrder),
    with: {
      fields: true,
    },
  });

  await db
    .update(envelopes)
    .set({
      ...updateDocumentOptions,
      status: DocumentStatus.PENDING,
    })
    .where(eq(envelopes.id, document.id));

  const latestDocument = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, document.id),
      with: {
        documentMeta: true,
      },
    }),
    "envelope",
  );

  return {
    document: latestDocument,
    recipients: createdRecipients,
  };
};

const seedFinishedDocument = async ({
  sender,
  teamId,
  recipients,
  options,
  label,
  status,
  completedAt,
  signingStatus,
  fieldInserted,
  signedAt,
}: {
  sender: User;
  teamId: number;
  recipients: Array<User | string>;
  options: CreateDocumentOptions;
  label: string;
  status: DocumentStatus;
  completedAt?: Date;
  signingStatus: SigningStatus;
  fieldInserted: boolean;
  signedAt?: Date;
}) => {
  const { key, createDocumentOptions = {} } = options;

  const { envelope, envelopeItem } = await insertEnvelopeWithItem({
    ownerId: sender.id,
    teamId,
    title: `[TEST] Document ${key} - ${label}`,
    status,
    completedAt,
    overrides: createDocumentOptions,
  });

  for (const [recipientIndex, recipient] of recipients.entries()) {
    await insertSeedRecipient({
      envelopeId: envelope.id,
      envelopeItemId: envelopeItem.id,
      recipient,
      signingOrder: recipientIndex + 1,
      state: {
        readStatus: ReadStatus.OPENED,
        sendStatus: SendStatus.SENT,
        signingStatus,
        signedAt,
        fieldInserted,
      },
    });
  }

  return {
    ...envelope,
    envelopeItems: [envelopeItem],
  };
};

export const seedCompletedDocument = async (
  sender: User,
  teamId: number,
  recipients: Array<User | string>,
  options: CreateDocumentOptions = {},
) =>
  seedFinishedDocument({
    sender,
    teamId,
    recipients,
    options,
    label: "Completed",
    status: DocumentStatus.COMPLETED,
    signingStatus: SigningStatus.SIGNED,
    fieldInserted: true,
    signedAt: new Date(),
  });

export const seedCancelledDocument = async (
  sender: User,
  teamId: number,
  recipients: Array<User | string>,
  options: CreateDocumentOptions = {},
) =>
  seedFinishedDocument({
    sender,
    teamId,
    recipients,
    options,
    label: "Cancelled",
    status: DocumentStatus.CANCELLED,
    completedAt: new Date(),
    signingStatus: SigningStatus.NOT_SIGNED,
    fieldInserted: false,
  });

/**
 * Create 5 team documents:
 * - Completed document with 2 recipients.
 * - Pending document with 1 recipient.
 * - Pending document with 4 recipients.
 * - Draft document with 3 recipients.
 * - Draft document with 2 recipients.
 *
 * Create 3 non team documents where the user is a team member:
 * - Completed document with 2 recipients.
 * - Pending document with 1 recipient.
 * - Draft document with 2 recipients.
 *
 * Create 3 non team documents where the user is not a team member, but the recipient is:
 * - Completed document with 2 recipients.
 * - Pending document with 1 recipient.
 * - Draft document with 2 recipients.
 *
 * This should result in the following team document dashboard counts:
 * - 0 Inbox
 * - 2 Pending
 * - 1 Completed
 * - 2 Draft
 * - 5 All
 */
export const seedTeamDocuments = async () => {
  const { team, owner, members } = await seedTeam({
    createTeamMembers: 4,
  });

  const documentOptions = {
    teamId: team.id,
  };

  const teamMember1 = members[0];
  const teamMember2 = members[1];
  const teamMember3 = members[2];
  const teamMember4 = members[3];

  const [
    { user: testUser1, team: testUser1Team },
    { user: testUser2, team: testUser2Team },
    { user: testUser3, team: testUser3Team },
    { user: testUser4 },
  ] = await Promise.all([seedUser(), seedUser(), seedUser(), seedUser()]);

  await seedDocuments([
    /**
     * Team documents.
     */
    {
      sender: teamMember1,
      teamId: team.id,
      recipients: [testUser1, testUser2],
      type: DocumentStatus.COMPLETED,
      documentOptions,
    },
    {
      sender: teamMember2,
      teamId: team.id,
      recipients: [testUser1],
      type: DocumentStatus.PENDING,
      documentOptions,
    },
    {
      sender: teamMember2,
      teamId: team.id,
      recipients: [testUser1, testUser2, testUser3, testUser4],
      type: DocumentStatus.PENDING,
      documentOptions,
    },
    {
      sender: teamMember2,
      teamId: team.id,
      recipients: [testUser1, testUser2, teamMember1],
      type: DocumentStatus.DRAFT,
      documentOptions,
    },
    {
      sender: owner,
      teamId: team.id,
      recipients: [testUser1, testUser2],
      type: DocumentStatus.DRAFT,
      documentOptions,
    },
    /**
     * Non team documents where the sender is a team member and recipient is not.
     */
    {
      sender: teamMember1,
      teamId: testUser3Team.id, // Not sure.
      recipients: [testUser1, testUser2],
      type: DocumentStatus.COMPLETED,
    },
    {
      sender: teamMember2,
      teamId: testUser3Team.id, // Not sure.
      recipients: [testUser1],
      type: DocumentStatus.PENDING,
    },
    {
      sender: teamMember3,
      teamId: testUser3Team.id, // Not sure.
      recipients: [testUser1, testUser2],
      type: DocumentStatus.DRAFT,
    },
    /**
     * Non team documents where the sender is not a team member and recipient is.
     */
    {
      sender: testUser1,
      teamId: testUser1Team.id,
      recipients: [teamMember1, teamMember2],
      type: DocumentStatus.COMPLETED,
    },
    {
      sender: testUser2,
      teamId: testUser2Team.id,
      recipients: [teamMember1],
      type: DocumentStatus.PENDING,
    },
    {
      sender: testUser3,
      teamId: testUser3Team.id,
      recipients: [teamMember1, teamMember2],
      type: DocumentStatus.DRAFT,
    },
  ]);

  return {
    team,
    teamOwner: owner,
    teamMember1,
    teamMember2,
    teamMember3,
    teamMember4,
    testUser1,
    testUser2,
    testUser3,
    testUser4,
  };
};
