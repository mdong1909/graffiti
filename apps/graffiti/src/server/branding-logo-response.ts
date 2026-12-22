import { sha256 } from "@graffiti/lib/universal/crypto";
import { getFileServerSide } from "@graffiti/lib/universal/upload/get-file.server";
import { loadLogo } from "@graffiti/lib/utils/images/logo";
import { logger } from "@graffiti/lib/utils/logger";

const CACHE_CONTROL = "public, max-age=0, stale-while-revalidate=86400";

const toHex = (bytes: Uint8Array) =>
  Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");

type BrandingLogoSettings = {
  brandingLogo: string;
  brandingEnabled: boolean;
} | null;

export const brandingLogoResponse = async (
  request: Request,
  settings: BrandingLogoSettings | undefined,
) => {
  if (!settings?.brandingLogo) {
    return Response.json({ status: "error", message: "Logo not found" }, { status: 404 });
  }

  if (!settings.brandingEnabled) {
    return Response.json({ status: "error", message: "Branding is not enabled" }, { status: 400 });
  }

  const etag = `"${toHex(sha256(settings.brandingLogo))}"`;

  if (request.headers.get("If-None-Match") === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": CACHE_CONTROL,
      },
    });
  }

  const file = await getFileServerSide({ data: settings.brandingLogo }).catch((error: unknown) => {
    logger.error(error);

    return null;
  });

  if (!file) {
    return Response.json({ status: "error", message: "Not found" }, { status: 404 });
  }

  const { content, contentType } = await loadLogo(file);

  return new Response(content, {
    headers: {
      "Content-Type": contentType,
      "Content-Length": content.length.toString(),
      "Cache-Control": CACHE_CONTROL,
      "X-Content-Type-Options": "nosniff",
      ETag: etag,
    },
  });
};
