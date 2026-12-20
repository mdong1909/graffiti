import { prisma } from '@documenso/prisma';

import type { TSiteSettingSchema } from './schema';
import { ZSiteSettingSchema } from './schema';

export const getSiteSetting = async <
  T extends TSiteSettingSchema['id'],
  U = Extract<TSiteSettingSchema, { id: T }>,
>(options: {
  id: T;
}): Promise<U> => {
  const { id } = options;

  const setting = await prisma.siteSettings.findFirstOrThrow({
    where: {
      id,
    },
  });

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Each id has its own schema variant, and U is the variant for this id.
  return ZSiteSettingSchema.parse(setting) as U;
};
