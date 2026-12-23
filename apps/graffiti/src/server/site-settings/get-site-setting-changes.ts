import { eq } from "drizzle-orm";

import { db } from "../../../db/client";
import { siteSettings, users } from "../../../db/schema/index";

/** Who last changed each site setting and when. `by` is null when their account is gone, or nobody has. */
export const getSiteSettingChanges = async () =>
  await db
    .select({
      id: siteSettings.id,
      by: users.name,
      at: siteSettings.lastModifiedAt,
    })
    .from(siteSettings)
    .leftJoin(users, eq(users.id, siteSettings.lastModifiedByUserId));
