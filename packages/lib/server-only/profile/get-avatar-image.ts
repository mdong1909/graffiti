import { db } from '@graffiti/db';
import { avatarImages } from '@graffiti/db/schema';
import { eq } from 'drizzle-orm';

import { loadAvatar } from '../../utils/images/avatar';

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

  return await loadAvatar(avatarImage.bytes);
};
