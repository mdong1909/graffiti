import { db } from "@graffiti/db/node";
import { envelopeContents } from "@graffiti/db/schema";
import {
  EnvelopeContentType,
  ZEnvelopeContentMetaSchema,
} from "@graffiti/lib/types/envelope-content-meta";
import { generateDatabaseId } from "@graffiti/lib/universal/id";
import { createCanvas } from "@napi-rs/canvas";
import type { APIRequestContext } from "@playwright/test";

import { apiReadUpload, apiTeamId } from "./api-seeds";

type AttachContentImageOptions = {
  envelopeId: string;
  envelopeItemId: string;
};

/**
 * Puts an image content on the first page of a draft envelope the way the editor does: the content row
 * first, then the file through the upload route. The caller must be signed in as an owner of the envelope.
 */
export const attachContentImage = async (
  api: APIRequestContext,
  { envelopeId, envelopeItemId }: AttachContentImageOptions,
) => {
  const envelopeContentId = generateDatabaseId("envelope_content");

  await db.insert(envelopeContents).values({
    id: envelopeContentId,
    envelopeId,
    envelopeItemId,
    contentMeta: ZEnvelopeContentMetaSchema.parse({
      type: EnvelopeContentType.IMAGE,
      page: 1,
      rotation: 0,
      zIndex: 0,
      positionX: 10,
      positionY: 10,
      width: 20,
      height: 10,
    }),
  });

  const png = await createCanvas(60, 30).encode("png");

  const formData = new FormData();

  formData.append("teamId", String(apiTeamId(api)));
  formData.append("file", new File([new Uint8Array(png)], "image.png", { type: "image/png" }));

  const response = await api.post(
    `/api/files/envelope/${envelopeId}/content/${envelopeContentId}/image`,
    {
      multipart: formData,
    },
  );

  await apiReadUpload(response, "content image upload");

  return { envelopeContentId };
};
