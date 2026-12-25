import { AppError } from "@graffiti/shared/errors/app-error.ts";
import type { APIRequestContext, Page } from "@playwright/test";

import type { FateResult } from "./fate";
import { callFate } from "./fate";

/**
 * The library's `AppError` code of a refused fate call, or fate's own code (`UNAUTHORIZED`, `BAD_REQUEST`, an HTTP
 * status) when the refusal carries none. `null` for an answer.
 */
export const fateErrorCode = (result: FateResult): string | null => {
  if (result.ok) {
    return null;
  }

  return AppError.parseFromJSON(result.error.issues?.appError)?.code ?? result.error.code;
};

/**
 * The `envelope` root: one envelope as the signed-in user reads it in their team, or `null`.
 */
export const fateEnvelope = async (
  api: APIRequestContext | Page,
  { envelopeId }: { envelopeId: string },
) => {
  const result = await callFate(api, {
    kind: "query",
    name: "envelope",
    args: {
      id: envelopeId,
    },
    select: ["envelopeId", "title", "status"],
  });

  const envelope = result.ok
    ? (result.data as {
        envelopeId: string;
        title: string;
        status: string;
      } | null)
    : null;

  return {
    result,
    envelope,
  };
};
