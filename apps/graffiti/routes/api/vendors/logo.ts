import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { z } from "zod";

import { defineAccountHandler } from "../../../src/server/account-route";
import { readPictureForm } from "../../../src/server/upload/read-picture-form";
import { AVATAR_MAX_BYTES } from "../../../src/shared/avatar";
import { setVendorLogo } from "../../../src/tools/vendors/vendor-logo.server";

const ZVendorLogoSchema = z.object({
  vendorId: z.string().min(1),
  /** Null removes the logo. */
  file: z.instanceof(File).nullable(),
});

/** Sets or removes a vendor's logo; `setVendorLogo` checks who may. Answers the new picture's id, or null. */
export const POST = defineAccountHandler(async ({ c, viewer }) => {
  const form = await readPictureForm(c.req.raw);
  const body = ZVendorLogoSchema.safeParse({
    vendorId: form?.get("vendorId"),
    file: form?.get("file") ?? null,
  });

  if (!body.success || (body.data.file && body.data.file.size > AVATAR_MAX_BYTES)) {
    throw new AppError(AppErrorCode.INVALID_BODY, {
      message: "Invalid logo upload",
    });
  }

  const { vendorId, file } = body.data;

  const logoImageId = await setVendorLogo(viewer.id, {
    id: vendorId,
    bytes: file && new Uint8Array(await file.arrayBuffer()),
  });

  return Response.json({
    logoImageId,
  });
});
