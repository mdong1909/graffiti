import { eq } from 'drizzle-orm';

import { db } from '@graffiti/db';
import { siteSettings } from '@graffiti/db/schema';

import { AppError, AppErrorCode } from '../../errors/app-error';

import type { TSiteSettingSchema } from './schema';
import { ZSiteSettingSchema } from './schema';

export const getSiteSetting = async <
  T extends TSiteSettingSchema['id'],
  U = Extract<TSiteSettingSchema, { id: T }>,
>(options: {
  id: T;
}): Promise<U> => {
  const { id } = options;

  const setting = await db.query.siteSettings.findFirst({
    where: eq(siteSettings.id, id),
  });

  if (!setting) {
    throw new AppError(AppErrorCode.NOT_FOUND, {
      message: 'Site setting not found',
    });
  }

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- Each id has its own schema variant, and U is the variant for this id.
  return ZSiteSettingSchema.parse(setting) as U;
};
