import { AppError } from "@graffiti/shared/errors/app-error.ts";

import type { FateResult } from "./fate";

/** The library's `AppError` code a fate refusal carries, or null for a success or a refusal without one. */
export const appErrorCodeOf = (result: FateResult) =>
  result.ok ? null : (AppError.parseFromJSON(result.error.issues?.appError)?.code ?? null);
