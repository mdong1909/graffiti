import { AppError } from '@graffiti/lib/errors/app-error';
import type { APIRequestContext, APIResponse } from '@playwright/test';
import { newAnonymousApi } from './api-contexts';
import { getAppUrl } from './app-url';
import { WEBAPP_ORIGIN_HEADERS } from './authentication';

type SignRouteAction =
  | 'field'
  | 'complete'
  | 'reject'
  | 'status'
  | 'items'
  | 'attachments'
  | 'access-auth-email'
  | 'access-auth-external-code'
  | 'report'
  | 'share'
  | 'csc';

const signRouteUrl = (token: string, action: SignRouteAction) =>
  `${getAppUrl()}/api/sign/${encodeURIComponent(token)}/${action}`;

/**
 * Posts to a recipient signing route (`routes/api/sign/[token]/*`) the way the signing page does, with no session.
 */
export const postSignRoute = async (
  request: APIRequestContext,
  token: string,
  action: SignRouteAction,
  data: Record<string, unknown> = {},
) =>
  await request.post(signRouteUrl(token, action), {
    headers: WEBAPP_ORIGIN_HEADERS,
    data,
  });

export const getSignRoute = async (
  request: APIRequestContext,
  token: string,
  action: SignRouteAction,
  params: Record<string, string> = {},
) =>
  await request.get(signRouteUrl(token, action), {
    params,
  });

/**
 * The `AppError` a signing route answered with.
 */
export const readSignRouteError = async (response: APIResponse) => AppError.parseFromJSON(await response.json());

type SigningLinkOptions = {
  token: string;
  envelopeId: string;
};

type CompleteWithTokenOptions = SigningLinkOptions & {
  nextSigner?: { email: string; name: string };
};

/**
 * Completes a recipient's signing the way the signing page does. Throws when the server refuses.
 */
export const completeDocumentWithTokenViaApi = async (
  request: APIRequestContext,
  { token, envelopeId, nextSigner }: CompleteWithTokenOptions,
) => {
  const response = await postSignRoute(request, token, 'complete', {
    envelopeId,
    nextSigner,
  });

  if (!response.ok()) {
    throw new Error(`Completing with the token failed with ${response.status()}: ${await response.text()}`);
  }
};

/**
 * Completes a recipient's signing from a fresh context with no session.
 */
export const completeAsRecipient = async (options: SigningLinkOptions) => {
  const api = await newAnonymousApi();

  await completeDocumentWithTokenViaApi(api, options);

  await api.dispose();
};

type RejectAsRecipientOptions = SigningLinkOptions & {
  reason: string;
};

export const rejectAsRecipient = async ({ token, envelopeId, reason }: RejectAsRecipientOptions) => {
  const api = await newAnonymousApi();

  const response = await postSignRoute(api, token, 'reject', {
    envelopeId,
    reason,
  });

  if (!response.ok()) {
    throw new Error(`Rejecting with the token failed with ${response.status()}: ${await response.text()}`);
  }

  await api.dispose();
};
