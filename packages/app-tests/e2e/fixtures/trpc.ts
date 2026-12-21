import { db } from '@graffiti/db/node';
import { envelopes, users } from '@graffiti/db/schema';
import { seedUser } from '@graffiti/db/seed/users';
import { assertFound } from '@graffiti/db/seed/utils';
import { AppError } from '@graffiti/lib/errors/app-error';
import { mapSecondaryIdToDocumentId } from '@graffiti/lib/utils/envelope';
import { dataTransformer } from '@graffiti/trpc/utils/data-transformer';
import { request as playwrightRequest } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { eq } from 'drizzle-orm';
import { apiSignInAs } from './api-seeds';
import { getAppUrl } from './app-url';
import { WEBAPP_ORIGIN_HEADERS } from './authentication';
import { readJson } from './json';

type TrpcErrorBody = {
  error: {
    json: {
      message: string;
      data?: {
        appError?: unknown;
      };
    };
  };
};

const readTrpcError = async (response: APIResponse) => {
  const { error } = await readJson<TrpcErrorBody>(response);

  return AppError.parseFromJSON(error.json.data?.appError) ?? AppError.parseError(new Error(error.json.message));
};

/**
 * Calls a tRPC mutation and returns the `AppError` it failed with, or `null` when it succeeded.
 * Tests that drove a server function directly and caught its `AppError` read the same error here.
 */
const callTrpc = async (api: APIRequestContext, procedure: string, input: unknown): Promise<AppError | null> => {
  const response = await api.post(`/api/trpc/${procedure}`, {
    data: dataTransformer.serialize(input),
  });

  return response.ok() ? null : await readTrpcError(response);
};

/** Same as `callTrpc`, but a failure throws, for setup steps that must succeed. */
export const callTrpcOrThrow = async (api: APIRequestContext, procedure: string, input: unknown) => {
  const error = await callTrpc(api, procedure, input);

  if (error) {
    throw error;
  }
};

/** Calls a tRPC mutation and returns its result, or throws the `AppError` it failed with. */
export const mutateTrpc = async <T>(api: APIRequestContext, procedure: string, input: unknown): Promise<T> => {
  const response = await api.post(`/api/trpc/${procedure}`, {
    data: dataTransformer.serialize(input),
  });

  if (!response.ok()) {
    throw await readTrpcError(response);
  }

  const body = await readJson<{ result: { data: unknown } }>(response);

  return dataTransformer.deserialize(body.result.data);
};

/** A request context with no session, the way a recipient opens their signing link. */
export const newAnonymousApi = async () =>
  await playwrightRequest.newContext({
    baseURL: getAppUrl(),
    extraHTTPHeaders: WEBAPP_ORIGIN_HEADERS,
  });

/** Signs in a fresh platform admin, for the `admin.*` procedures. */
export const newAdminApi = async () => {
  const { user } = await seedUser({ isAdmin: true });

  return await apiSignInAs(user);
};

const getLegacyDocumentId = async (envelopeId: string) => {
  const envelope = assertFound(
    await db.query.envelopes.findFirst({
      where: eq(envelopes.id, envelopeId),
      columns: {
        secondaryId: true,
      },
    }),
    'envelope',
  );

  return mapSecondaryIdToDocumentId(envelope.secondaryId);
};

type SigningLinkOptions = {
  token: string;
  envelopeId: string;
};

/** Completes a recipient's signing the way the signing page does. */
export const completeAsRecipient = async ({ token, envelopeId }: SigningLinkOptions) => {
  const api = await newAnonymousApi();

  await callTrpcOrThrow(api, 'recipient.completeDocumentWithToken', {
    token,
    documentId: await getLegacyDocumentId(envelopeId),
  });

  await api.dispose();
};

type RejectAsRecipientOptions = SigningLinkOptions & {
  reason: string;
};

export const rejectAsRecipient = async ({ token, envelopeId, reason }: RejectAsRecipientOptions) => {
  const api = await newAnonymousApi();

  await callTrpcOrThrow(api, 'recipient.rejectDocumentWithToken', {
    token,
    documentId: await getLegacyDocumentId(envelopeId),
    reason,
  });

  await api.dispose();
};

type CreateTeamOptions = {
  userId: number;
  teamName: string;
  teamUrl: string;
  organisationId: string;
  inheritMembers: boolean;
};

/** Creates a team the way the organisation's create-team dialog does, signed in as `userId`. */
export const createTeam = async ({ userId, teamName, teamUrl, organisationId, inheritMembers }: CreateTeamOptions) => {
  const user = assertFound(
    await db.query.users.findFirst({
      where: eq(users.id, userId),
      columns: {
        email: true,
      },
    }),
    'user',
  );

  const api = await apiSignInAs(user);

  await callTrpcOrThrow(api, 'team.create', {
    organisationId,
    teamName,
    teamUrl,
    inheritMembers,
  });

  await api.dispose();
};
