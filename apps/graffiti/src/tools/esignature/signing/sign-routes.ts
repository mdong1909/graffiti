import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import {
  ZConfirmSigningResponseSchema,
  ZPasskeyChallengeResponseSchema,
} from "@graffiti/shared/types/identity-confirmation.ts";
import type { TConfirmSigningRequest } from "@graffiti/shared/types/identity-confirmation.ts";
import {
  ZAccessAuth2FAEmailResponseSchema,
  ZAttachmentsByTokenResponseSchema,
  ZCompleteDocumentWithTokenResponseSchema,
  ZCscSignEnvelopeResponseSchema,
  ZEnvelopeItemsByTokenResponseSchema,
  ZShareLinkResponseSchema,
  ZSigningStatusResponseSchema,
} from "@graffiti/shared/types/signing/recipient-signing.ts";
import type {
  TCompleteDocumentWithTokenRequest,
  TRejectDocumentWithTokenRequest,
} from "@graffiti/shared/types/signing/recipient-signing.ts";
import { ZSignEnvelopeFieldResponseSchema } from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import type { TSignEnvelopeFieldRequest } from "@graffiti/shared/types/signing/sign-envelope-field.ts";
import { z } from "zod";

import { askForPasskey } from "~/client/auth/ask-for-passkey";

// The recipient signing routes, `routes/api/sign/[token]/*`. Each throws the library's `AppError` the route answered
// with.
export const signField = async (token: string, body: TSignEnvelopeFieldRequest) =>
  await postSignRoute(token, "field", body, ZSignEnvelopeFieldResponseSchema);

export const completeSigning = async (token: string, body: TCompleteDocumentWithTokenRequest) =>
  await postSignRoute(token, "complete", body, ZCompleteDocumentWithTokenResponseSchema);

export const confirmSigningWithPassword = async (token: string, password: string) =>
  await postConfirmation(token, {
    type: "PASSWORD",
    password,
  });

export const confirmSigningWithPasskey = async (token: string) =>
  await postConfirmation(
    token,
    await askForPasskey(
      await postSignRoute(token, "confirm/challenge", {}, ZPasskeyChallengeResponseSchema),
    ),
  );

const postConfirmation = async (token: string, body: TConfirmSigningRequest) =>
  (await postSignRoute(token, "confirm", body, ZConfirmSigningResponseSchema)).confirmationId;

export const rejectSigning = async (token: string, body: TRejectDocumentWithTokenRequest) => {
  await postSignRoute(token, "reject", body, ZOkSchema);
};

export const fetchSigningStatus = async (token: string) =>
  (await getSignRoute(token, "status", {}, ZSigningStatusResponseSchema)).status;

export const fetchEnvelopeItemsByToken = async (token: string, envelopeId: string) =>
  (await getSignRoute(token, "items", { envelopeId }, ZEnvelopeItemsByTokenResponseSchema)).data;

export const fetchAttachmentsByToken = async (token: string, envelopeId: string) =>
  (await getSignRoute(token, "attachments", { envelopeId }, ZAttachmentsByTokenResponseSchema))
    .data;

export const requestAccessAuth2FAEmail = async (token: string) =>
  await postSignRoute(token, "access-auth-email", {}, ZAccessAuth2FAEmailResponseSchema);

export const reportSender = async (token: string) => {
  await postSignRoute(token, "report", {}, ZOkSchema);
};

export const createShareLinkByToken = async (token: string, envelopeId: string) =>
  await postSignRoute(token, "share", { envelopeId }, ZShareLinkResponseSchema);

export const signEnvelopeWithCsc = async (token: string, sessionId: string) =>
  await postSignRoute(token, "csc", { sessionId }, ZCscSignEnvelopeResponseSchema);

const ZOkSchema = z.object({
  ok: z.literal(true),
});

const signRoutePath = (token: string, action: string) =>
  `/api/sign/${encodeURIComponent(token)}/${action}`;

const postSignRoute = async <Schema extends z.ZodType>(
  token: string,
  action: string,
  body: unknown,
  schema: Schema,
): Promise<z.output<Schema>> => {
  const response = await fetch(signRoutePath(token, action), {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
  });

  return await readSignResponse(response, schema);
};

const getSignRoute = async <Schema extends z.ZodType>(
  token: string,
  action: string,
  query: Record<string, string>,
  schema: Schema,
): Promise<z.output<Schema>> => {
  const search = new URLSearchParams(query).toString();
  const response = await fetch(
    search ? `${signRoutePath(token, action)}?${search}` : signRoutePath(token, action),
  );

  return await readSignResponse(response, schema);
};

const readSignResponse = async <Schema extends z.ZodType>(
  response: Response,
  schema: Schema,
): Promise<z.output<Schema>> => {
  const json: unknown = await response.json().catch(() => null);

  if (!response.ok) {
    throw (
      AppError.parseFromJSON(json) ??
      new AppError(AppErrorCode.UNKNOWN_ERROR, {
        statusCode: response.status,
      })
    );
  }

  return schema.parse(json);
};
