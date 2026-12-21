import { z } from 'zod';

import { ZEnvelopeContentSchema } from '../types/envelope-content';
import { ZEditorEnvelopeSchema } from '../types/envelope-editor';
import type { TEditorEnvelope } from '../types/envelope-editor';
import { ZFieldSchema } from '../types/field';
import { ZRecipientLiteSchema } from '../types/recipient';
import type { TRecipientLite } from '../types/recipient';

/**
 * A list field as fate sends it.
 */
type RecordList<Node> = {
  items: ReadonlyArray<{
    node: Node;
  }>;
};

const ZRecipientRecordDataSchema = z.object({
  id: z.number(),
  envelopeId: z.string(),
  email: z.string(),
  name: z.string(),
  role: z.string(),
  token: z.string(),
  readStatus: z.string(),
  signingStatus: z.string(),
  sendStatus: z.string(),
  signingOrder: z.number().nullable(),
  rejectionReason: z.string().nullable(),
  authOptions: z.string(),
  signedAt: z.string().nullable(),
  expiresAt: z.string().nullable(),
  expirationNotifiedAt: z.string().nullable(),
  documentDeletedAt: z.string().nullable(),
});

/**
 * A recipient as fate sends it: dates as ISO text and `authOptions` as JSON text.
 */
type RecipientRecordData = z.infer<typeof ZRecipientRecordDataSchema>;

const ZFieldRecordDataSchema = z.object({
  id: z.string(),
  envelopeId: z.string(),
  envelopeItemId: z.string(),
  type: z.string(),
  recipientId: z.number(),
  page: z.number(),
  positionX: z.string(),
  positionY: z.string(),
  width: z.string(),
  height: z.string(),
  customText: z.string(),
  inserted: z.boolean(),
  fieldMeta: z.string(),
  groupId: z.string().nullable(),
  externalId: z.string().nullable(),
});

/**
 * A field as fate sends it: `fieldMeta` as JSON text.
 */
type FieldRecordData = z.infer<typeof ZFieldRecordDataSchema>;

const ZEnvelopeContentRecordDataSchema = z.object({
  id: z.string(),
  envelopeId: z.string(),
  envelopeItemId: z.string(),
  contentMeta: z.string(),
  dataContentId: z.string().nullable(),
});

/**
 * A content as fate sends it: `contentMeta` as JSON text.
 */
type EnvelopeContentRecordData = z.infer<typeof ZEnvelopeContentRecordDataSchema>;

const recordList = <Node extends z.ZodType>(node: Node) =>
  z.object({
    items: z.array(
      z.object({
        node,
      }),
    ),
  });

/**
 * An `Envelope` record with everything the editor reads, as fate sends it.
 */
export type EditorEnvelopeRecordData = {
  envelopeId: string;
  teamId: number;
  teamUrl: string;
  teamOrganisationId: string;
  type: string;
  templateType: string;
  title: string;
  status: string;
  visibility: string;
  source: string;
  externalId: string | null;
  folderId: string | null;
  publicTitle: string;
  publicDescription: string;
  authOptions: string;
  documentMeta: string;
  userId: number;
  ownerName: string;
  ownerEmail: string;
  completedAt: string | null;
  deletedAt: string | null;
  recipients: RecordList<RecipientRecordData>;
  envelopeItems: RecordList<{
    id: string;
    envelopeId: string;
    title: string;
    order: number;
    documentDataId: string;
  }>;
  fields: RecordList<FieldRecordData>;
  contents: RecordList<EnvelopeContentRecordData>;
  attachments: RecordList<{
    id: string;
    type: string;
    label: string;
    data: string;
  }>;
};

/**
 * The envelope in the shape the editor and the document's renderer read, checked against `ZEditorEnvelopeSchema`.
 */
export const toEditorEnvelope = (record: EditorEnvelopeRecordData): TEditorEnvelope =>
  ZEditorEnvelopeSchema.parse({
    id: record.envelopeId,
    type: record.type,
    templateType: record.templateType,
    status: record.status,
    source: record.source,
    visibility: record.visibility,
    externalId: record.externalId,
    completedAt: toDate(record.completedAt),
    deletedAt: toDate(record.deletedAt),
    title: record.title,
    authOptions: parseJsonText(record.authOptions),
    publicTitle: record.publicTitle,
    publicDescription: record.publicDescription,
    userId: record.userId,
    teamId: record.teamId,
    folderId: record.folderId,
    documentMeta: parseJsonText(record.documentMeta),
    recipients: nodes(record.recipients).map(toRecipientInput),
    fields: nodes(record.fields).map(toFieldInput),
    contents: nodes(record.contents).map(toContentInput),
    envelopeItems: nodes(record.envelopeItems).map((item) => ({
      id: item.id,
      envelopeId: item.envelopeId,
      title: item.title,
      order: item.order,
      documentDataId: item.documentDataId,
    })),
    team: {
      id: record.teamId,
      url: record.teamUrl,
      organisationId: record.teamOrganisationId,
    },
    user: {
      id: record.userId,
      name: record.ownerName,
      email: record.ownerEmail,
    },
    attachments: nodes(record.attachments).map((attachment) => ({
      id: attachment.id,
      type: attachment.type,
      label: attachment.label,
      data: attachment.data,
    })),
  });

/**
 * The answer of the `envelope.setRecipients` mutation: the recipients as saved, each new one with the `clientId` the
 * save named it by.
 */
export const parseRecipientsSave = (value: unknown): Array<TRecipientLite & { clientId: string | null }> => {
  const save = z
    .object({
      recipients: recordList(ZRecipientRecordDataSchema),
      assignedIds: z.string(),
    })
    .parse(value);

  const assigned = z
    .array(
      z.object({
        clientId: z.string(),
        id: z.number(),
      }),
    )
    .parse(parseJsonText(save.assignedIds));

  return nodes(save.recipients).map((recipient) => ({
    ...ZRecipientLiteSchema.parse(toRecipientInput(recipient)),
    clientId: assigned.find((entry) => entry.id === recipient.id)?.clientId ?? null,
  }));
};

/**
 * The answer of the `envelope.setFields` mutation: the envelope's fields as saved.
 */
export const parseFieldsSave = (value: unknown): TEditorEnvelope['fields'] =>
  nodes(
    z
      .object({
        fields: recordList(ZFieldRecordDataSchema),
      })
      .parse(value).fields,
  ).map((field) => ZFieldSchema.parse(toFieldInput(field)));

/**
 * The answer of the `envelope.setContents` mutation: the contents as saved, each new one with the `formId` the save
 * named it by.
 */
export const parseContentsSave = (value: unknown): Array<TEditorEnvelope['contents'][number] & { formId?: string }> => {
  const save = z
    .object({
      contents: recordList(ZEnvelopeContentRecordDataSchema),
      assignedIds: z.string(),
    })
    .parse(value);

  const assigned = z
    .array(
      z.object({
        formId: z.string(),
        id: z.string(),
      }),
    )
    .parse(parseJsonText(save.assignedIds));

  return nodes(save.contents).map((content) => ({
    ...ZEnvelopeContentSchema.parse(toContentInput(content)),
    formId: assigned.find((entry) => entry.id === content.id)?.formId,
  }));
};

/**
 * The records of a list field as fate sends it.
 */
export const nodes = <Node>(list: RecordList<Node>): Array<Node> => list.items.map((item) => item.node);

const toRecipientInput = (recipient: RecipientRecordData) => ({
  ...recipient,
  authOptions: parseJsonText(recipient.authOptions),
  signedAt: toDate(recipient.signedAt),
  expiresAt: toDate(recipient.expiresAt),
  expirationNotifiedAt: toDate(recipient.expirationNotifiedAt),
  documentDeletedAt: toDate(recipient.documentDeletedAt),
});

const toFieldInput = (field: FieldRecordData) => ({
  ...field,
  fieldMeta: parseJsonText(field.fieldMeta),
});

const toContentInput = (content: EnvelopeContentRecordData) => ({
  ...content,
  contentMeta: parseJsonText(content.contentMeta),
});

const parseJsonText = (text: string) => z.json().parse(JSON.parse(text));

const toDate = (value: string | null) => (value ? new Date(value) : null);
