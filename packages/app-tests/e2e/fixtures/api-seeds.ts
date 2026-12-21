/**
 * tRPC-based seed fixtures for E2E tests.
 *
 * These fixtures create documents, envelopes, recipients, fields and folders
 * through the same tRPC procedures the editor uses, authenticated with a real
 * session. This ensures all creation-time side effects (PDF normalization,
 * field meta defaults, etc.) are exercised the same way a real user would
 * trigger them.
 *
 * Usage:
 *   const { envelope, api, user, team } = await apiSeedDraftDocument({
 *     title: 'My Document',
 *     recipients: [{ email: 'signer@example.com', name: 'Signer', role: 'SIGNER' }],
 *   });
 */

import fs from 'node:fs';
import path from 'node:path';
import { seedUser } from '@graffiti/db/seed/users';
import type { TEditorEnvelope } from '@graffiti/lib/types/envelope-editor';
import type { TCreateEnvelopePayload } from '@graffiti/lib/types/envelope/create-envelope';
import type { TDistributeEnvelopeMeta } from '@graffiti/lib/types/envelope/update-envelope';
import type { TSetEnvelopeRecipientsResponse } from '@graffiti/trpc/server/envelope-router/set-envelope-recipients.types';
import { dataTransformer } from '@graffiti/trpc/utils/data-transformer';
import { expect, request as playwrightRequest } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { getAppUrl } from './app-url';

import { FIELD_GROUPS_TEST_FIELDS } from '../../constants/field-groups-pdf';
import { WEBAPP_ORIGIN_HEADERS } from './authentication';
import type { FateResult } from './fate';
import { callFate } from './fate';
import { readJson } from './json';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const WEBAPP_BASE_URL = getAppUrl();

export const examplePdfBuffer = fs.readFileSync(path.join(__dirname, '../../../../assets/example.pdf'));
const fieldGroupsPdfBuffer = fs.readFileSync(path.join(__dirname, '../../../../assets/field-groups.pdf'));

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * An envelope with its recipients, fields and items, as the editor reads it (`envelope.editor.get`).
 */
export type TGetEnvelopeResponse = TEditorEnvelope;

export type TDistributeEnvelopeResponse = {
  success: true;
  id: string;
  recipients: Array<{
    id: number;
    name: string;
    email: string;
    token: string;
    role: TGetEnvelopeResponse['recipients'][number]['role'];
    signingOrder: number | null;
    signingUrl: string;
  }>;
};

export type ApiRecipient = {
  email: string;
  name?: string;
  role?: 'SIGNER' | 'APPROVER' | 'VIEWER' | 'CC' | 'ASSISTANT';
  signingOrder?: number;
  accessAuth?: Array<string>;
  actionAuth?: Array<string>;
};

export type ApiField = {
  recipientId: number;
  envelopeItemId?: string;
  type: string;
  page?: number;
  positionX?: number;
  positionY?: number;
  width?: number;
  height?: number;
  fieldMeta?: Record<string, unknown>;
  groupId?: string;
  externalId?: string;
};

export type ApiSeedContext = {
  user: Awaited<ReturnType<typeof seedUser>>['user'];
  team: Awaited<ReturnType<typeof seedUser>>['team'];
  /** Request context holding the seeded user's session cookie. */
  api: APIRequestContext;
};

export type ApiSeedEnvelopeOptions = {
  title?: string;
  type?: 'DOCUMENT';
  externalId?: string;
  visibility?: string;
  globalAccessAuth?: Array<string>;
  globalActionAuth?: Array<string>;
  folderId?: string;
  pdfFile?: { name: string; data: Buffer };
  meta?: TCreateEnvelopePayload['meta'];
  recipients?: Array<
    ApiRecipient & {
      fields?: Array<{
        type: string;
        identifier?: string | number;
        page?: number;
        positionX?: number;
        positionY?: number;
        width?: number;
        height?: number;
        fieldMeta?: Record<string, unknown>;
        groupId?: string;
        externalId?: string;
      }>;
    }
  >;
};

// ---------------------------------------------------------------------------
// Core API helpers (low-level)
// ---------------------------------------------------------------------------

/**
 * Sign an existing user in and return a request context that sends the session
 * cookie and, when given, the team header on every call.
 */
export const apiSignInAs = async (user: { email: string }, team?: { id: number }): Promise<APIRequestContext> => {
  const api = await signInAs(user, team);

  if (team) {
    API_TEAM_IDS.set(api, team.id);
  }

  return api;
};

/**
 * The team a context signed in with: the upload routes and fate take it explicitly, where tRPC read the
 * `x-team-id` header.
 */
export const apiTeamId = (api: APIRequestContext): number => {
  const teamId = API_TEAM_IDS.get(api);

  if (teamId === undefined) {
    throw new Error('This request context was not signed in with a team.');
  }

  return teamId;
};

const API_TEAM_IDS = new WeakMap<APIRequestContext, number>();

const signInAs = async (user: { email: string }, team?: { id: number }): Promise<APIRequestContext> => {
  const api = await playwrightRequest.newContext({
    baseURL: WEBAPP_BASE_URL,
    extraHTTPHeaders: {
      ...WEBAPP_ORIGIN_HEADERS,
      ...(team && { 'x-team-id': String(team.id) }),
    },
  });

  const signInRes = await api.post('/api/auth/sign-in/email', {
    data: {
      email: user.email,
      password: 'password',
    },
  });

  expect(signInRes.ok(), `sign in failed: ${await signInRes.text()}`).toBeTruthy();

  return api;
};

/**
 * Create a fresh user + team and sign in.
 */
export const apiCreateTestContext = async (): Promise<ApiSeedContext> => {
  const { user, team } = await seedUser();

  return { user, team, api: await apiSignInAs(user, team) };
};

export const apiReadTrpc = async <T>(res: APIResponse, procedure: string): Promise<T> => {
  expect(res.ok(), `${procedure} failed: ${await res.text()}`).toBeTruthy();

  const body = await readJson<{ result: { data: unknown } }>(res);

  return dataTransformer.deserialize(body.result.data) as T;
};

/**
 * Call a JSON tRPC mutation as the seeded user.
 */
export const apiMutate = async <T>(api: APIRequestContext, procedure: string, input: unknown): Promise<T> => {
  const res = await api.post(`/api/trpc/${procedure}`, {
    data: dataTransformer.serialize(input),
  });

  return await apiReadTrpc<T>(res, procedure);
};

/**
 * Call a JSON tRPC mutation as the seeded user and return the raw response,
 * for tests that assert on failures.
 */
export const apiMutateRaw = async (api: APIRequestContext, procedure: string, input: unknown): Promise<APIResponse> => {
  return await api.post(`/api/trpc/${procedure}`, {
    data: dataTransformer.serialize(input),
  });
};

const apiQuery = async <T>(api: APIRequestContext, procedure: string, input: unknown): Promise<T> => {
  const res = await api.get(`/api/trpc/${procedure}`, {
    params: { input: JSON.stringify(dataTransformer.serialize(input)) },
  });

  return await apiReadTrpc<T>(res, procedure);
};

/**
 * Create an envelope via API V2 with a PDF file attached.
 *
 * This is the lowest-level envelope creation function. It creates the
 * envelope with optional inline recipients and fields in a single call.
 */
export const apiCreateEnvelope = async (
  api: APIRequestContext,
  options: ApiSeedEnvelopeOptions = {},
): Promise<{ id: string }> => {
  const {
    title = '[TEST] API Seeded Envelope',
    type = 'DOCUMENT',
    externalId,
    visibility,
    globalAccessAuth,
    globalActionAuth,
    folderId,
    pdfFile,
    meta,
    recipients,
  } = options;

  // Build payload as a plain object. The API receives this as a JSON string
  // inside multipart form data, so strict TypeScript union narrowing is not
  // required - the server validates with Zod at runtime.
  const payload: Record<string, unknown> = {
    title,
    type,
  };

  if (externalId !== undefined) {
    payload.externalId = externalId;
  }

  if (visibility !== undefined) {
    payload.visibility = visibility;
  }

  if (globalAccessAuth !== undefined) {
    payload.globalAccessAuth = globalAccessAuth;
  }

  if (globalActionAuth !== undefined) {
    payload.globalActionAuth = globalActionAuth;
  }

  if (folderId !== undefined) {
    payload.folderId = folderId;
  }

  if (meta !== undefined) {
    payload.meta = meta;
  }

  if (recipients !== undefined) {
    payload.recipients = recipients.map((r) => {
      const recipientPayload: Record<string, unknown> = {
        email: r.email,
        name: r.name ?? r.email,
        role: r.role ?? 'SIGNER',
      };

      if (r.signingOrder !== undefined) {
        recipientPayload.signingOrder = r.signingOrder;
      }

      if (r.accessAuth !== undefined) {
        recipientPayload.accessAuth = r.accessAuth;
      }

      if (r.actionAuth !== undefined) {
        recipientPayload.actionAuth = r.actionAuth;
      }

      if (r.fields !== undefined) {
        recipientPayload.fields = r.fields.map((f) => {
          const fieldPayload: Record<string, unknown> = {
            type: f.type,
            page: f.page ?? 1,
            positionX: f.positionX ?? 10,
            positionY: f.positionY ?? 10,
            width: f.width ?? 15,
            height: f.height ?? 5,
          };

          if (f.identifier !== undefined) {
            fieldPayload.identifier = f.identifier;
          }

          if (f.fieldMeta !== undefined) {
            fieldPayload.fieldMeta = f.fieldMeta;
          }

          if (f.groupId !== undefined) {
            fieldPayload.groupId = f.groupId;
          }

          if (f.externalId !== undefined) {
            fieldPayload.externalId = f.externalId;
          }

          return fieldPayload;
        });
      }

      return recipientPayload;
    });
  }

  const pdf = pdfFile ?? { name: 'example.pdf', data: examplePdfBuffer };

  const res = await apiUploadEnvelopeRaw(api, payload, [pdf]);

  return await apiReadUpload<{ id: string }>(res, 'envelope create');
};

/**
 * Posts a create upload (`routes/api/files/envelope/create.ts`) in the context's team and returns the raw response.
 */
export const apiUploadEnvelopeRaw = async (
  api: APIRequestContext,
  payload: unknown,
  files: Array<{ name: string; data: Buffer; type?: string }>,
  teamId = apiTeamId(api),
): Promise<APIResponse> => {
  const formData = new FormData();
  formData.append('teamId', String(teamId));
  formData.append('payload', JSON.stringify(payload));

  for (const file of files) {
    formData.append(
      'files',
      new File([new Uint8Array(file.data)], file.name, { type: file.type ?? 'application/pdf' }),
    );
  }

  return await api.post('/api/files/envelope/create', {
    multipart: formData,
  });
};

/**
 * The JSON an upload route answered with, failing the test with the body when it refused.
 */
export const apiReadUpload = async <T>(res: APIResponse, label: string): Promise<T> => {
  expect(res.ok(), `${label} failed: ${await res.text()}`).toBeTruthy();

  return await readJson<T>(res);
};

/**
 * Add another PDF to an envelope as a new envelope item.
 */
export const apiCreateEnvelopeItem = async (
  api: APIRequestContext,
  envelopeId: string,
  fileName: string,
): Promise<void> => {
  const formData = new FormData();
  formData.append('teamId', String(apiTeamId(api)));
  formData.append('files', new File([new Uint8Array(examplePdfBuffer)], fileName, { type: 'application/pdf' }));

  const res = await api.post(`/api/files/envelope/${encodeURIComponent(envelopeId)}/items`, {
    multipart: formData,
  });

  await apiReadUpload(res, 'envelope items upload');
};

export const apiGetEnvelope = async (api: APIRequestContext, envelopeId: string): Promise<TGetEnvelopeResponse> => {
  return await apiQuery<TGetEnvelopeResponse>(api, 'envelope.editor.get', { envelopeId });
};

/**
 * Add recipients to an existing envelope, the same way the editor saves them.
 * Existing recipients are preserved. Returns the raw response, for tests that
 * assert on failures.
 */
export const apiCreateRecipientsRaw = async (
  api: APIRequestContext,
  envelopeId: string,
  recipients: Array<ApiRecipient>,
): Promise<APIResponse> => {
  const existing = (await apiGetEnvelope(api, envelopeId)).recipients;

  return await apiMutateRaw(api, 'envelope.recipient.set', {
    envelopeId,
    envelopeType: 'DOCUMENT',
    recipients: [
      ...existing.map((r) => ({
        id: r.id,
        email: r.email,
        name: r.name,
        role: r.role,
        signingOrder: r.signingOrder ?? undefined,
      })),
      ...recipients.map((r) => ({
        email: r.email,
        name: r.name ?? r.email,
        role: r.role ?? 'SIGNER',
        signingOrder: r.signingOrder,
        actionAuth: r.actionAuth,
      })),
    ],
  });
};

/**
 * Add recipients to an existing envelope. Existing recipients are preserved.
 * Returns only the recipients that were added, in the order given.
 */
const apiCreateRecipients = async (
  api: APIRequestContext,
  envelopeId: string,
  recipients: Array<ApiRecipient>,
): Promise<TSetEnvelopeRecipientsResponse> => {
  const existingCount = (await apiGetEnvelope(api, envelopeId)).recipients.length;

  const result = await apiReadTrpc<TSetEnvelopeRecipientsResponse>(
    await apiCreateRecipientsRaw(api, envelopeId, recipients),
    'envelope.recipient.set',
  );

  return {
    data: result.data.slice(existingCount),
  };
};

export type ApiSetFieldInput = Record<string, unknown> & { id?: string };

/**
 * Replace the fields of an envelope, the same way the editor saves them. `edit`
 * receives the stored fields (with ids) and returns the full list to save, so
 * fields it leaves out are deleted. Returns the raw response, for tests that
 * assert on failures.
 */
export const apiSetFieldsRaw = async (
  api: APIRequestContext,
  envelopeId: string,
  edit: (existing: Array<ApiSetFieldInput>) => Array<ApiSetFieldInput>,
): Promise<APIResponse> => {
  const stored = (await apiGetEnvelope(api, envelopeId)).fields;

  const existing = stored.map((f) => ({
    id: f.id,
    envelopeItemId: f.envelopeItemId,
    recipientId: f.recipientId,
    type: f.type,
    page: f.page,
    positionX: Number(f.positionX),
    positionY: Number(f.positionY),
    width: Number(f.width),
    height: Number(f.height),
    fieldMeta: f.fieldMeta ?? undefined,
    groupId: f.groupId ?? undefined,
    externalId: f.externalId ?? undefined,
  }));

  return await apiMutateRaw(api, 'envelope.field.set', {
    envelopeId,
    envelopeType: 'DOCUMENT',
    fields: edit(existing),
  });
};

/**
 * Add fields to an existing envelope. Existing fields are preserved.
 */
export const apiCreateFields = async (
  api: APIRequestContext,
  envelopeId: string,
  fields: Array<ApiField>,
): Promise<void> => {
  const res = await apiSetFieldsRaw(api, envelopeId, (existing) => [
    ...existing,
    ...fields.map((f) => ({
      envelopeItemId: f.envelopeItemId,
      recipientId: f.recipientId,
      type: f.type,
      page: f.page ?? 1,
      positionX: f.positionX ?? 10,
      positionY: f.positionY ?? 10,
      width: f.width ?? 15,
      height: f.height ?? 5,
      fieldMeta: f.fieldMeta,
      groupId: f.groupId,
      externalId: f.externalId,
    })),
  ]);

  await apiReadTrpc(res, 'envelope.field.set');
};

/**
 * Sends an envelope through fate's `envelope.distribute` in the context's team and returns fate's answer, for tests
 * that assert on refusals.
 */
export const apiDistributeEnvelopeRaw = async (
  api: APIRequestContext,
  envelopeId: string,
  meta?: TDistributeEnvelopeMeta,
): Promise<FateResult> =>
  await callFate(api, {
    kind: 'mutation',
    name: 'envelope.distribute',
    input: {
      teamId: apiTeamId(api),
      envelopeId,
      ...(meta !== undefined && { meta }),
    },
    select: ['id'],
  });

/**
 * Distribute (send) an envelope.
 * Returns the distribute response which includes signing URLs for recipients.
 */
export const apiDistributeEnvelope = async (
  api: APIRequestContext,
  envelopeId: string,
  meta?: TDistributeEnvelopeMeta,
): Promise<TDistributeEnvelopeResponse> => {
  const result = await apiDistributeEnvelopeRaw(api, envelopeId, meta);

  expect(result.ok, `envelope.distribute failed: ${JSON.stringify(result)}`).toBeTruthy();

  const { recipients } = await apiGetEnvelope(api, envelopeId);

  return {
    success: true,
    id: envelopeId,
    recipients: recipients.map((recipient) => ({
      id: recipient.id,
      name: recipient.name,
      email: recipient.email,
      token: recipient.token,
      role: recipient.role,
      signingOrder: recipient.signingOrder,
      signingUrl: `${WEBAPP_BASE_URL}/sign/${recipient.token}`,
    })),
  };
};

// ---------------------------------------------------------------------------
// High-level seed functions (composites)
// ---------------------------------------------------------------------------

export type ApiSeedResult = {
  /** The created envelope/document. */
  envelope: TGetEnvelopeResponse;
  /** Authenticated request context for further tRPC calls as the seeded user. */
  api: APIRequestContext;
  /** The seeded user. */
  user: ApiSeedContext['user'];
  /** The seeded team. */
  team: ApiSeedContext['team'];
};

export type ApiSeedDocumentOptions = {
  /** Document title. Default: '[TEST] API Document - Draft' */
  title?: string;
  /** Recipients to add to the document. */
  recipients?: Array<ApiRecipient>;
  /** Fields to add per recipient. If provided, must match recipients order. */
  fieldsPerRecipient?: Array<
    Array<{
      type: string;
      page?: number;
      positionX?: number;
      positionY?: number;
      width?: number;
      height?: number;
      fieldMeta?: Record<string, unknown>;
      groupId?: string;
      externalId?: string;
    }>
  >;
  /** External ID for the envelope. */
  externalId?: string;
  /** Document visibility setting. */
  visibility?: string;
  /** Global access auth requirements. */
  globalAccessAuth?: Array<string>;
  /** Global action auth requirements. */
  globalActionAuth?: Array<string>;
  /** Folder ID to place the document in. */
  folderId?: string;
  /** Document meta settings. */
  meta?: TCreateEnvelopePayload['meta'];
  /** Custom PDF file. Default: example.pdf */
  pdfFile?: { name: string; data: Buffer };
  /** Reuse an existing test context instead of creating a new one. */
  context?: ApiSeedContext;
};

/**
 * Create a draft document via API V2.
 *
 * Creates a user, team, session, and a DRAFT document. Optionally adds
 * recipients and fields.
 *
 * @example
 * ```ts
 * const { envelope, api, user, team } = await apiSeedDraftDocument({
 *   title: 'My Document',
 *   recipients: [{ email: 'signer@test.com', name: 'Test Signer' }],
 * });
 * ```
 */
export const apiSeedDraftDocument = async (options: ApiSeedDocumentOptions = {}): Promise<ApiSeedResult> => {
  const ctx = options.context ?? (await apiCreateTestContext());

  // Create the envelope with inline recipients if provided
  const createOptions: ApiSeedEnvelopeOptions = {
    title: options.title ?? '[TEST] API Document - Draft',
    type: 'DOCUMENT',
    externalId: options.externalId,
    visibility: options.visibility,
    globalAccessAuth: options.globalAccessAuth,
    globalActionAuth: options.globalActionAuth,
    folderId: options.folderId,
    meta: options.meta,
    pdfFile: options.pdfFile,
  };

  // If we have recipients but no per-recipient fields, use inline creation
  if (options.recipients && !options.fieldsPerRecipient) {
    createOptions.recipients = options.recipients.map((r) => ({
      ...r,
      role: r.role ?? 'SIGNER',
    }));
  }

  const { id: envelopeId } = await apiCreateEnvelope(ctx.api, createOptions);

  // If we need per-recipient fields, add recipients and fields separately
  if (options.recipients && options.fieldsPerRecipient) {
    const recipientsRes = await apiCreateRecipients(ctx.api, envelopeId, options.recipients);

    // Get envelope to resolve envelope item IDs
    const envelopeData = await apiGetEnvelope(ctx.api, envelopeId);
    const firstItemId = envelopeData.envelopeItems[0]?.id;

    // Create fields for each recipient
    for (const [index, recipientFields] of options.fieldsPerRecipient.entries()) {
      if (recipientFields.length === 0) {
        continue;
      }

      const recipientId = recipientsRes.data[index].id;

      await apiCreateFields(
        ctx.api,
        envelopeId,
        recipientFields.map((f) => ({
          ...f,
          recipientId,
          envelopeItemId: firstItemId,
          type: f.type,
        })),
      );
    }
  }

  const envelope = await apiGetEnvelope(ctx.api, envelopeId);

  return { envelope, api: ctx.api, user: ctx.user, team: ctx.team };
};

export type ApiSeedPendingDocumentOptions = ApiSeedDocumentOptions & {
  /** Distribution meta (subject, message, etc.). */
  distributeMeta?: TDistributeEnvelopeMeta;
};

/**
 * Seed a pending (distributed) document via API V2.
 *
 * Creates the document, adds recipients with SIGNATURE fields, then
 * distributes (sends) it. The response includes signing URLs for each
 * recipient.
 *
 * Every SIGNER recipient must have at least one SIGNATURE field for
 * distribution to succeed. If you don't provide `fieldsPerRecipient`,
 * a default SIGNATURE field is added for each SIGNER/APPROVER recipient.
 *
 * @example
 * ```ts
 * const { envelope, distributeResult, api } = await apiSeedPendingDocument({
 *   recipients: [
 *     { email: 'signer@test.com', name: 'Signer' },
 *     { email: 'viewer@test.com', name: 'Viewer', role: 'VIEWER' },
 *   ],
 * });
 *
 * // Access signing URL:
 * const signingUrl = distributeResult.recipients[0].signingUrl;
 * ```
 */
export const apiSeedPendingDocument = async (
  options: ApiSeedPendingDocumentOptions = {},
): Promise<
  ApiSeedResult & {
    distributeResult: TDistributeEnvelopeResponse;
  }
> => {
  const ctx = options.context ?? (await apiCreateTestContext());

  const recipients = options.recipients ?? [
    {
      email: `signer-${Date.now()}@test.graffiti.test`,
      name: 'Test Signer',
      role: 'SIGNER' as const,
    },
  ];

  // Create the base envelope
  const { id: envelopeId } = await apiCreateEnvelope(ctx.api, {
    title: options.title ?? '[TEST] API Document - Pending',
    type: 'DOCUMENT',
    externalId: options.externalId,
    visibility: options.visibility,
    globalAccessAuth: options.globalAccessAuth,
    globalActionAuth: options.globalActionAuth,
    folderId: options.folderId,
    meta: options.meta,
    pdfFile: options.pdfFile,
  });

  // Add recipients
  const recipientsRes = await apiCreateRecipients(ctx.api, envelopeId, recipients);

  // Get envelope for item IDs
  const envelopeData = await apiGetEnvelope(ctx.api, envelopeId);
  const firstItemId = envelopeData.envelopeItems[0]?.id;

  // Add fields
  if (options.fieldsPerRecipient) {
    for (const [index, recipientFields] of options.fieldsPerRecipient.entries()) {
      if (recipientFields.length === 0) {
        continue;
      }

      await apiCreateFields(
        ctx.api,
        envelopeId,
        recipientFields.map((f) => ({
          ...f,
          recipientId: recipientsRes.data[index].id,
          envelopeItemId: firstItemId,
          type: f.type,
        })),
      );
    }
  } else {
    // Auto-add a SIGNATURE field for each SIGNER/APPROVER recipient
    const signerFields: Array<ApiField> = [];

    for (const [index, r] of recipientsRes.data.entries()) {
      const role = recipients[index].role ?? 'SIGNER';

      if (role === 'SIGNER' || role === 'APPROVER') {
        signerFields.push({
          recipientId: r.id,
          envelopeItemId: firstItemId,
          type: 'SIGNATURE',
          page: 1,
          positionX: 10,
          positionY: 10 + index * 10,
          width: 15,
          height: 5,
        });
      }
    }

    if (signerFields.length > 0) {
      await apiCreateFields(ctx.api, envelopeId, signerFields);
    }
  }

  // Distribute
  const distributeResult = await apiDistributeEnvelope(ctx.api, envelopeId, options.distributeMeta);

  const envelope = await apiGetEnvelope(ctx.api, envelopeId);

  return {
    envelope,
    distributeResult,
    api: ctx.api,
    user: ctx.user,
    team: ctx.team,
  };
};

/**
 * Seed a pending document using `assets/field-groups.pdf` with every grouped field
 * defined in `constants/field-groups-pdf.ts` attached to a single signer.
 *
 * @example
 * ```ts
 * const { envelope, distributeResult } = await apiSeedFieldGroupsDocument();
 * const textA = findFieldGroupTestField(envelope.fields, FIELD_GROUP_EXTERNAL_IDS.textA);
 * ```
 */
export const apiSeedFieldGroupsDocument = async (
  options: { recipient?: ApiRecipient; context?: ApiSeedContext } = {},
): Promise<ApiSeedResult & { distributeResult: TDistributeEnvelopeResponse }> => {
  const recipient = options.recipient ?? {
    email: `field-groups-signer-${Date.now()}@test.graffiti.test`,
    name: 'Field Groups Signer',
    role: 'SIGNER' as const,
  };

  return await apiSeedPendingDocument({
    context: options.context,
    title: '[TEST] Field groups',
    pdfFile: { name: 'field-groups.pdf', data: fieldGroupsPdfBuffer },
    recipients: [recipient],
    fieldsPerRecipient: [
      FIELD_GROUPS_TEST_FIELDS.map((field) => ({
        type: field.type,
        page: field.page,
        positionX: field.positionX,
        positionY: field.positionY,
        width: field.width,
        height: field.height,
        fieldMeta: field.fieldMeta,
        groupId: field.groupId ?? undefined,
        externalId: field.externalId,
      })),
    ],
  });
};
