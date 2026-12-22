import { loadAvatar } from "@graffiti/server/images/avatar.ts";
import { getFileServerSide } from "@graffiti/server/upload/get-file.ts";
import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { avatarImages } from "../../../db/schema/index";

export type GetAvatarImageOptions = {
  id: string;
};

export const getAvatarImage = async ({ id }: GetAvatarImageOptions) => {
  const avatarImage = await db.query.avatarImages.findFirst({
    where: eq(avatarImages.id, id),
  });

  if (!avatarImage) {
    return null;
  }

  const bytes = await getFileServerSide({ data: avatarImage.key });

  return await loadAvatar(bytes);
};
