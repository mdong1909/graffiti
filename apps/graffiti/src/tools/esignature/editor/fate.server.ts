import type { FieldType } from "@graffiti/shared/records/enums.ts";
import { dataView } from "@nkzw/fate/server";
import type { Entity } from "@nkzw/fate/server";

import { fateType } from "../../../server/fate/define";

/**
 * A field of an envelope, as the editor and the document page read it. The position and size are the stored
 * decimal text; `fieldMeta` is JSON text.
 */
export type FieldRecord = {
  id: string;
  envelopeId: string;
  envelopeItemId: string;
  type: FieldType;
  recipientId: number;
  page: number;
  positionX: string;
  positionY: string;
  width: string;
  height: string;
  customText: string;
  inserted: boolean;
  fieldMeta: string;
  groupId: string | null;
  externalId: string | null;
};

export const fieldDataView = dataView<FieldRecord>("Field")({
  id: true,
  envelopeId: true,
  envelopeItemId: true,
  type: true,
  recipientId: true,
  page: true,
  positionX: true,
  positionY: true,
  width: true,
  height: true,
  customText: true,
  inserted: true,
  fieldMeta: true,
  groupId: true,
  externalId: true,
});

export type Field = Entity<typeof fieldDataView, "Field">;

/**
 * A text or image placed on an envelope's page. `contentMeta` is JSON text.
 */
export type EnvelopeContentRecord = {
  id: string;
  envelopeId: string;
  envelopeItemId: string;
  contentMeta: string;
  dataContentId: string | null;
};

export const envelopeContentDataView = dataView<EnvelopeContentRecord>("EnvelopeContent")({
  id: true,
  envelopeId: true,
  envelopeItemId: true,
  contentMeta: true,
  dataContentId: true,
});

export type EnvelopeContent = Entity<typeof envelopeContentDataView, "EnvelopeContent">;

/**
 * The signature inserted into a signature field, keyed by the field's id.
 */
export type FieldSignatureRecord = {
  id: string;
  signatureImageAsBase64: string | null;
  typedSignature: string | null;
};

export const fieldSignatureDataView = dataView<FieldSignatureRecord>("FieldSignature")({
  id: true,
  signatureImageAsBase64: true,
  typedSignature: true,
});

export type FieldSignature = Entity<typeof fieldSignatureDataView, "FieldSignature">;

/**
 * Fields, contents and signatures are only reached through their envelope, which checks access.
 */
const fieldType = fateType<FieldRecord>({
  view: fieldDataView,
  byIds: async () => [],
});

const envelopeContentType = fateType<EnvelopeContentRecord>({
  view: envelopeContentDataView,
  byIds: async () => [],
});

const fieldSignatureType = fateType<FieldSignatureRecord>({
  view: fieldSignatureDataView,
  byIds: async () => [],
});

export const toFieldRecord = (field: {
  id: string;
  envelopeId: string;
  envelopeItemId: string;
  type: FieldType;
  recipientId: number;
  page: number;
  positionX: string;
  positionY: string;
  width: string;
  height: string;
  customText: string;
  inserted: boolean;
  fieldMeta: unknown;
  groupId: string | null;
  externalId: string | null;
}): FieldRecord => ({
  id: field.id,
  envelopeId: field.envelopeId,
  envelopeItemId: field.envelopeItemId,
  type: field.type,
  recipientId: field.recipientId,
  page: field.page,
  positionX: field.positionX,
  positionY: field.positionY,
  width: field.width,
  height: field.height,
  customText: field.customText,
  inserted: field.inserted,
  fieldMeta: JSON.stringify(field.fieldMeta ?? null),
  groupId: field.groupId,
  externalId: field.externalId,
});

export const toEnvelopeContentRecord = (content: {
  id: string;
  envelopeId: string;
  envelopeItemId: string;
  contentMeta: unknown;
  dataContentId: string | null;
}): EnvelopeContentRecord => ({
  id: content.id,
  envelopeId: content.envelopeId,
  envelopeItemId: content.envelopeItemId,
  contentMeta: JSON.stringify(content.contentMeta),
  dataContentId: content.dataContentId,
});

export default [fieldType, envelopeContentType, fieldSignatureType];
