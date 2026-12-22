import type { APIRequestContext } from "@playwright/test";

import { getAppUrl } from "./app-url";

type GetEnvelopeItemPdfOptions = {
  envelopeId: string;
  envelopeItemId: string;
  documentDataId: string;
  version: "initial" | "current";
};

/**
 * Downloads an envelope item's PDF through the session-authed file route, the same URL the PDF viewer
 * loads. `initial` is the file as uploaded, `current` the one the envelope now points at.
 */
export const getEnvelopeItemPdf = async (
  request: APIRequestContext,
  { envelopeId, envelopeItemId, documentDataId, version }: GetEnvelopeItemPdfOptions,
) => {
  const url = `${getAppUrl()}/api/files/envelope/${envelopeId}/envelopeItem/${envelopeItemId}/dataId/${documentDataId}/${version}/item.pdf`;

  const response = await request.get(url);

  if (!response.ok()) {
    throw new Error(`Downloading ${url} failed with ${response.status()}`);
  }

  return new Uint8Array(await response.body());
};
