import {
  BRANDING_LOGO_ALLOWED_TYPES,
  BRANDING_LOGO_MAX_SIZE_BYTES,
  BRANDING_LOGO_MAX_SIZE_MB,
} from "@graffiti/lib/constants/branding";
import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { apiTeamRouteRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limits";
import { updateTeamBrandingLogo } from "@graffiti/lib/server-only/team/update-team-branding-logo";
import { assertUserNotDisabled } from "@graffiti/lib/server-only/user/assert-user-not-disabled";
import { defineHandler } from "void";
import { z } from "zod";

import { appErrorResponse } from "../../../../../src/server/app-error-response";
import { rateLimitMiddleware } from "../../../../../src/server/rate-limit";
import { getOptionalSessionState } from "../../../../../src/server/require-session";

const ZUploadTeamBrandingLogoSchema = z.object({
  teamId: z.coerce.number().int(),
  brandingLogo: z
    .instanceof(File)
    .refine((file) => file.size <= BRANDING_LOGO_MAX_SIZE_BYTES, {
      message: `File cannot be larger than ${BRANDING_LOGO_MAX_SIZE_MB}MB`,
    })
    .refine((file) => BRANDING_LOGO_ALLOWED_TYPES.includes(file.type), {
      message: "File must be a JPG, PNG, or WebP image",
    })
    .optional(),
});

/**
 * Sets a team's branding logo from a multipart `teamId` and `brandingLogo`, or clears it when `brandingLogo` is
 * left out. Only the team's managers may, as `updateTeamBrandingLogo` checks.
 */
export const POST = defineHandler(rateLimitMiddleware(apiTeamRouteRateLimit), async (c) => {
  try {
    const session = getOptionalSessionState();

    if (!session) {
      throw new AppError(AppErrorCode.UNAUTHORIZED, {
        message: "Invalid session.",
      });
    }

    assertUserNotDisabled(session.user);

    const form = await c.req.parseBody().catch(() => null);
    const parsed = ZUploadTeamBrandingLogoSchema.safeParse({
      teamId: form?.teamId,
      brandingLogo: form?.brandingLogo || undefined,
    });

    if (!parsed.success) {
      throw new AppError(AppErrorCode.INVALID_BODY, {
        message: parsed.error.issues[0]?.message ?? "Invalid upload.",
      });
    }

    await updateTeamBrandingLogo({
      userId: session.user.id,
      teamId: parsed.data.teamId,
      brandingLogo: parsed.data.brandingLogo,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }

  return c.json({ ok: true });
});
