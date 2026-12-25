import { SIGNATURE_DISCLOSURE_VERSION } from "@graffiti/shared/constants/signature-disclosure.ts";
import { AppError } from "@graffiti/shared/errors/app-error.ts";
import { ZConfirmSigningResponseSchema } from "@graffiti/shared/types/identity-confirmation.ts";
import type { APIRequestContext, APIResponse } from "@playwright/test";

import { getAppUrl } from "./app-url";
import { WEBAPP_ORIGIN_HEADERS } from "./authentication";

type SignRouteAction =
  | "field"
  | "complete"
  | "reject"
  | "status"
  | "items"
  | "access-auth-email"
  | "access-auth-external-code"
  | "csc"
  | "confirm"
  | "confirm/challenge";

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
export const readSignRouteError = async (response: APIResponse) =>
  AppError.parseFromJSON(await response.json());

type SigningLinkOptions = {
  token: string;
  envelopeId: string;
};

type CompleteWithTokenOptions = SigningLinkOptions & {
  confirmationId?: string;
};

/**
 * Confirms as the signed-in signer with their password and returns the confirmation to complete with.
 */
export const confirmSigningViaApi = async (
  request: APIRequestContext,
  token: string,
  password = "password",
) => {
  const response = await postSignRoute(request, token, "confirm", {
    type: "PASSWORD",
    password,
  });

  if (!response.ok()) {
    throw new Error(`Confirming failed with ${response.status()}: ${await response.text()}`);
  }

  return ZConfirmSigningResponseSchema.parse(await response.json()).confirmationId;
};

/**
 * Completes a recipient's signing the way the signing page does. Throws when the server refuses.
 */
export const completeDocumentWithTokenViaApi = async (
  request: APIRequestContext,
  { token, envelopeId, confirmationId }: CompleteWithTokenOptions,
) => {
  const response = await postSignRoute(request, token, "complete", {
    envelopeId,
    confirmationId,
    agreedDisclosure: SIGNATURE_DISCLOSURE_VERSION,
  });

  if (!response.ok()) {
    throw new Error(
      `Completing with the token failed with ${response.status()}: ${await response.text()}`,
    );
  }
};
