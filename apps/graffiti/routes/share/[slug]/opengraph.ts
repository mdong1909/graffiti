import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { defineHandler } from "void";
import { html } from "void/html";
import { renderOgImage } from "void/image";

import { getRecipientOrSenderByShareLinkSlug } from "~/tools/esignature/documents/get-recipient-or-sender-by-share-link-slug.server";

import { loadAssetBytes, loadAssetDataUrl } from "../../../src/server/assets";
import { getShareImageSignature } from "../../../src/tools/esignature/documents/share-image.server";

const CARD_OFFSET_TOP = 173;
const CARD_OFFSET_LEFT = 307;
const CARD_WIDTH = 590;
const CARD_HEIGHT = 337;

const IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export const GET = defineHandler(async (c) => {
  const slug = c.req.param("slug");

  // QR codes are not supported for OpenGraph images
  if (!slug || slug.startsWith("qr_")) {
    return c.json({ error: "Not found" }, 404);
  }

  const recipientOrSender = await getRecipientOrSenderByShareLinkSlug({ slug }).catch(
    (error: unknown) => {
      if (AppError.parseError(error).code === AppErrorCode.NOT_FOUND) {
        return null;
      }

      throw error;
    },
  );

  if (!recipientOrSender) {
    return c.json({ error: "Not found" }, 404);
  }

  const { signatureImage, signatureName, isRecipient } = getShareImageSignature(recipientOrSender);

  const [frame, interRegular, interSemiBold, caveatRegular] = await Promise.all([
    loadAssetDataUrl(c, "/static/og-share-frame2.png", "image/png"),
    loadAssetBytes(c, "/fonts/inter-regular.ttf"),
    loadAssetBytes(c, "/fonts/inter-semibold.ttf"),
    loadAssetBytes(c, "/fonts/caveat-regular.ttf"),
  ]);

  const nameFontSize = Math.max(Math.min((CARD_WIDTH * 1.5) / signatureName.length, 80), 36);

  const cardBox = `position: absolute; box-sizing: border-box; padding: 24px 48px; display: flex; align-items: center; justify-content: center; text-align: center; top: ${CARD_OFFSET_TOP}px; left: ${CARD_OFFSET_LEFT}px; width: ${CARD_WIDTH}px; height: ${CARD_HEIGHT}px;`;

  // `signatureImage` is only ever a data URL, so the renderer never fetches a URL the signer chose.
  const card = signatureImage
    ? html`<div style="${cardBox}">
        <img
          src="${signatureImage}"
          alt="signature"
          style="opacity: 0.6; height: 100%; max-width: 100%"
        />
      </div>`
    : html`<p
        style="${cardBox} margin: 0; margin-top: -8px; color: #64748b; font-family: Caveat; font-size: ${nameFontSize}px"
      >
        ${signatureName}
      </p>`;

  const png = await renderOgImage(
    html`<div
      style="display: flex; position: relative; width: 100%; height: 100%; background: white"
    >
      <img
        src="${frame}"
        alt="og-share-frame"
        style="position: absolute; top: 0; left: 0; width: 100%; height: 100%"
      />
      ${card}
      <div
        style="position: absolute; display: flex; width: 100%; top: ${CARD_OFFSET_TOP - 78}px; left: ${CARD_OFFSET_LEFT}px"
      >
        <!-- The margin keeps the heading level with the "Join Graffiti" text baked into the frame image. -->
        <h2
          style="margin: 20px 0 0; font-size: 20px; color: #828282; font-family: Inter; font-weight: 700"
        >
          ${isRecipient ? "Document Signed!" : "Document Sent!"}
        </h2>
      </div>
    </div>`,
    {
      ...IMAGE_SIZE,
      font: ["Inter", "Caveat", "sans-serif"],
      fonts: [
        { name: "Caveat", data: caveatRegular },
        { name: "Inter", data: interRegular, weight: 400 },
        { name: "Inter", data: interSemiBold, weight: 600 },
      ],
    },
  );

  return new Response(png, {
    headers: {
      "Content-Type": "image/png",
      "Content-Length": png.byteLength.toString(),
      "Cache-Control": "public, max-age=31536000, immutable",
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, OPTIONS",
    },
  });
});
