import { FolderType } from "@graffiti/shared/records/enums.ts";
import type { User } from "@graffiti/shared/records/rows.ts";

import { db } from "../client";
import { folders } from "../schema/index";

type CreateFolderOptions = {
  type?: string;
  createFolderOptions?: Partial<typeof folders.$inferInsert>;
};

export const seedBlankFolder = async (
  user: User,
  teamId: number,
  options: CreateFolderOptions = {},
) => {
  const [folder] = await db
    .insert(folders)
    .values({
      name: "My folder",
      userId: user.id,
      teamId,
      type: FolderType.DOCUMENT,
      ...options.createFolderOptions,
    })
    .returning();

  return folder;
};
