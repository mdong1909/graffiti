import { seedUser } from '@graffiti/db/seed/users';
import { AppError } from '@graffiti/lib/errors/app-error';
import { dataTransformer } from '@graffiti/trpc/utils/data-transformer';
import { request as playwrightRequest } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';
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
