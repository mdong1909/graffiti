import { toArrayBufferBytes } from "@graffiti/shared/bytes.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";

import { PRIVATE_FILE_HEADERS } from "~/server/private-file-headers";
import { rateLimitMiddleware } from "~/server/rate-limit";
import { apiFateRateLimit } from "~/server/rate-limit/rate-limits";
import { getOptionalSessionState } from "~/server/require-session";
import { hasActivePermission } from "~/server/team/get-active-team";
import { assertUserNotDisabled } from "~/server/user/assert-user-not-disabled";
import { UNSAFE_generateAnyCertificatePdf } from "~/tools/esignature/files/envelope-pdfs.server";

/**
 * Any completed or rejected document's certificate as a PDF download, for admins, with the refusals tRPC's `adminProcedure` gave.
 */
export const GET = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  const session = getOptionalSessionState();

  if (!session) {
    return c.json({ error: "You must be logged in to perform this action." }, 401);
  }

  try {
    assertUserNotDisabled(session.user);

    if (!(await hasActivePermission(session.user.id, "site.manage"))) {
      return c.json({ error: "Not authorized to perform this action." }, 401);
    }

    const { bytes, envelopeTitle } = await UNSAFE_generateAnyCertificatePdf(
      c.req.param("envelopeId") ?? "",
    );

    return c.body(toArrayBufferBytes(bytes), 200, {
      ...PRIVATE_FILE_HEADERS,
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition(`${envelopeTitle} - Certificate.pdf`, {
        type: "attachment",
      }),
    });
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }

    const status = error.code === AppErrorCode.NOT_FOUND ? 404 : (error.statusCode ?? 400);

    return Response.json(
      {
        error: error.message,
      },
      {
        status,
      },
    );
  }
});
