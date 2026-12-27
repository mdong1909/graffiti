import type { Context } from "hono";
import { z } from "zod";

import { PRIVATE_FILE_HEADERS } from "../../../server/private-file-headers";
import { appErrorResponse } from "../documents/app-error-response.server";
import { requireRouteSession } from "../documents/route-session.server";

type PdfGenerator = (options: {
  userId: number;
  estateId: number;
  envelopeId: string;
}) => Promise<{ bytes: Uint8Array; envelopeTitle: string }>;

/**
 * A generated PDF of an envelope, downloaded by a signed-in user in the team named by `?estateId=`. The file name is
 * the envelope's title plus `suffix`.
 */
export const pdfDownloadResponse = async (c: Context, suffix: string, generate: PdfGenerator) => {
  const estateId = z.coerce.number().int().positive().safeParse(c.req.query("estateId"));

  if (!estateId.success) {
    return c.json({ error: "Expected a estateId" }, 400);
  }

  try {
    const { user } = requireRouteSession();

    const { bytes, envelopeTitle } = await generate({
      userId: user.id,
      estateId: estateId.data,
      envelopeId: c.req.param("envelopeId") ?? "",
    });

    const fileName = `${envelopeTitle}${suffix}`;

    // `c.body`, not a new Response: it keeps the X-RateLimit headers the route's middleware set on `c`.
    return c.body(new Uint8Array(bytes), 200, {
      ...PRIVATE_FILE_HEADERS,
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}`,
    });
  } catch (error) {
    return appErrorResponse(c, error);
  }
};
