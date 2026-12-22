import { db } from "../src/client";
import { FolderType } from "../src/enums";
import { folders } from "../src/schema";
import type { User } from "../src/types";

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
