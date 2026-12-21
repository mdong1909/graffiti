import { db } from '@graffiti/db';
import { adminTags } from '@graffiti/db/schema';

import type { TCreateAdminTagInput } from '../../types/admin/tags';
import { generateDatabaseId } from '../../universal/id';

export type CreateAdminTagOptions = TCreateAdminTagInput & {
  createdByUserId: number;
};

export const createAdminTag = async ({
  userId,
  organisationId,
  type,
  description,
  createdByUserId,
}: CreateAdminTagOptions) => {
  const [tag] = await db
    .insert(adminTags)
    .values({
      id: generateDatabaseId('admin_tag'),
      type,
      description,
      userId,
      organisationId,
      createdByUserId,
    })
    .returning();

  return tag;
};
