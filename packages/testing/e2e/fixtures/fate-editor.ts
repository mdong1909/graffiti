import type { TEditorEnvelope } from "@graffiti/shared/types/envelope-editor.ts";
import { toEditorEnvelope } from "@graffiti/shared/utils/editor-envelope-record.ts";
import type { EditorEnvelopeRecordData } from "@graffiti/shared/utils/editor-envelope-record.ts";
import type { APIRequestContext, Page } from "@playwright/test";

import type { FateResult } from "./fate";
import { callFate } from "./fate";

const RECIPIENT_FIELDS = [
  "id",
  "envelopeId",
  "email",
  "name",
  "role",
  "token",
  "readStatus",
  "signingStatus",
  "sendStatus",
  "signingOrder",
  "rejectionReason",
  "authOptions",
  "signedAt",
  "expiresAt",
  "expirationNotifiedAt",
  "documentDeletedAt",
];

const FIELD_FIELDS = [
  "id",
  "envelopeId",
  "envelopeItemId",
  "type",
  "recipientId",
  "page",
  "positionX",
  "positionY",
  "width",
  "height",
  "customText",
  "inserted",
  "fieldMeta",
  "groupId",
  "externalId",
];

const CONTENT_FIELDS = ["id", "envelopeId", "envelopeItemId", "contentMeta", "dataContentId"];

const under = (list: string, fields: Array<string>) => fields.map((field) => `${list}.${field}`);

/**
 * What the editor reads of an envelope, as `apps/graffiti/src/tools/esignature/editor/views.ts` selects it.
 */
const EDITOR_ENVELOPE_SELECT = [
  "id",
  "envelopeId",
  "teamId",
  "teamUrl",
  "type",
  "templateType",
  "title",
  "status",
  "visibility",
  "source",
  "externalId",
  "folderId",
  "publicTitle",
  "publicDescription",
  "authOptions",
  "documentMeta",
  "userId",
  "ownerName",
  "ownerEmail",
  "completedAt",
  "deletedAt",
  ...under("recipients", RECIPIENT_FIELDS),
  ...under("envelopeItems", ["id", "envelopeId", "title", "order", "documentDataId"]),
  ...under("fields", FIELD_FIELDS),
  ...under("contents", CONTENT_FIELDS),
  ...under("attachments", ["id", "type", "label", "data"]),
];

/**
 * The `envelope` root as the editor reads it, in the team at `teamUrl`. `envelope` is null when the viewer may not
 * read it there.
 */
export const fateGetEditorEnvelope = async (
  api: APIRequestContext | Page,
  {
    teamUrl,
    envelopeId,
  }: {
    teamUrl: string;
    envelopeId: string;
  },
): Promise<{ result: FateResult; envelope: TEditorEnvelope | null }> => {
  const result = await callFate(api, {
    kind: "query",
    name: "envelope",
    args: {
      teamUrl,
      id: envelopeId,
    },
    select: EDITOR_ENVELOPE_SELECT,
  });

  const record = result.ok ? (result.data as EditorEnvelopeRecordData | null) : null;

  return {
    result,
    envelope: record ? toEditorEnvelope(record) : null,
  };
};

/**
 * The editor's recipient save (`envelope.setRecipients`), answering the saved recipients and the ids given to new
 * ones.
 */
export const fateSetRecipients = async (
  api: APIRequestContext | Page,
  input: Record<string, unknown>,
) =>
  await callFate(api, {
    kind: "mutation",
    name: "envelope.setRecipients",
    input,
    select: ["id", "assignedIds", ...under("recipients", RECIPIENT_FIELDS)],
  });

/**
 * The editor's field save (`envelope.setFields`), answering the envelope's fields as saved.
 */
export const fateSetFields = async (
  api: APIRequestContext | Page,
  input: Record<string, unknown>,
) =>
  await callFate(api, {
    kind: "mutation",
    name: "envelope.setFields",
    input,
    select: ["id", ...under("fields", FIELD_FIELDS)],
  });

/**
 * The editor's content save (`envelope.setContents`), answering the contents as saved and the ids given to new ones.
 */
export const fateSetContents = async (
  api: APIRequestContext | Page,
  input: Record<string, unknown>,
) =>
  await callFate(api, {
    kind: "mutation",
    name: "envelope.setContents",
    input,
    select: ["id", "assignedIds", ...under("contents", CONTENT_FIELDS)],
  });

/**
 * Renames or reorders envelope items (`envelope.updateItems`).
 */
export const fateUpdateEnvelopeItems = async (
  api: APIRequestContext | Page,
  input: {
    teamId: number;
    envelopeId: string;
    data: Array<{ envelopeItemId: string; title?: string; order?: number }>;
  },
) =>
  await callFate(api, {
    kind: "mutation",
    name: "envelope.updateItems",
    input,
    select: ["id"],
  });

/**
 * Deletes an envelope item (`envelopeItem.delete`).
 */
export const fateDeleteEnvelopeItem = async (
  api: APIRequestContext | Page,
  input: {
    teamId: number;
    envelopeId: string;
    id: string;
  },
) =>
  await callFate(api, {
    kind: "mutation",
    name: "envelopeItem.delete",
    input,
    select: ["id"],
  });

/**
 * The records of a list field in a fate answer.
 */
export const fateNodes = <T>(data: unknown, list: string): Array<T> => {
  const value = (data as Record<string, { items: Array<{ node: T }> }> | null)?.[list];

  return value ? value.items.map((item) => item.node) : [];
};
