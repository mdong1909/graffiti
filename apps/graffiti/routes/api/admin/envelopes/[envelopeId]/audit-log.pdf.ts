import { AppError, AppErrorCode } from "@graffiti/lib/errors/app-error";
import { adminGenerateAuditLogPdf } from "@graffiti/lib/server-only/admin/admin-generate-audit-log-pdf";
import { apiFateRateLimit } from "@graffiti/lib/server-only/rate-limit/rate-limits";
import { assertUserNotDisabled } from "@graffiti/lib/server-only/user/assert-user-not-disabled";
import { toArrayBufferBytes } from "@graffiti/lib/universal/bytes";
import { isAdmin } from "@graffiti/lib/utils/is-admin";
import contentDisposition from "content-disposition";
import { defineHandler } from "void";

import { rateLimitMiddleware } from "~/server/rate-limit";
import { getOptionalSessionState } from "~/server/require-session";

/**
 * Any document's audit log as a PDF download, for admins, with the refusals tRPC's `adminProcedure` gave.
 */
export const GET = defineHandler(rateLimitMiddleware(apiFateRateLimit), async (c) => {
  const session = getOptionalSessionState();

  if (!session) {
    return c.json({ error: "You must be logged in to perform this action." }, 401);
  }

  try {
    assertUserNotDisabled(session.user);

    if (!isAdmin(session.user)) {
      return c.json({ error: "Not authorized to perform this action." }, 401);
    }

    const { pdf, envelopeTitle } = await adminGenerateAuditLogPdf({
      envelopeId: c.req.param("envelopeId") ?? "",
    });

    return c.body(toArrayBufferBytes(pdf), 200, {
      "Content-Type": "application/pdf",
      "Content-Disposition": contentDisposition(`${envelopeTitle} - Audit Logs.pdf`, {
        type: "attachment",
      }),
      "Cache-Control": "private, no-store",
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
