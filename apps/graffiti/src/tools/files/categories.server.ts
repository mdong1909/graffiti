import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FileCategoryStatus, FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, inArray, isNull, ne } from "drizzle-orm";
import type { SQLWrapper } from "drizzle-orm";

import { db } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import { categories, fileCategories, files } from "../../../db/schema/index";
import { requireFilesTeam } from "./require-files-team.server";
import type { CreateCategoryInput, SetFileCategoriesInput, UpdateCategoryInput } from "./schema";
import { startCheckingUncategorized } from "./start-categorizing.server";

/** The team's categories by name. Every one, when `ids` is left out. */
export const findCategories = async (teamId: number, ids?: ReadonlyArray<string>) =>
  await db
    .select({
      id: categories.id,
      name: categories.name,
      description: categories.description,
    })
    .from(categories)
    .where(and(eq(categories.teamId, teamId), ids && inArray(categories.id, [...ids])))
    .orderBy(asc(categories.name));

export type CategoryDetails = Awaited<ReturnType<typeof findCategories>>[number];

export type FileCategoryNames = {
  /** The ones it is in. */
  applied: Array<string>;
  /** The ones the AI isn't sure of. */
  unsure: Array<string>;
};

/** The names of the categories of each file that has some, by the file's id. */
export const findFileCategoryNames = async (fileIds: ReadonlyArray<string> | SQLWrapper) => {
  const rows = await db
    .select({
      fileId: fileCategories.fileId,
      name: categories.name,
      status: fileCategories.status,
    })
    .from(fileCategories)
    .innerJoin(categories, eq(categories.id, fileCategories.categoryId))
    .where(
      and(
        inArray(fileCategories.fileId, fileIds),
        ne(fileCategories.status, FileCategoryStatus.REMOVED),
      ),
    )
    .orderBy(asc(categories.name));

  const names = new Map<string, FileCategoryNames>();

  for (const { fileId, name, status } of rows) {
    const found = names.get(fileId) ?? { applied: [], unsure: [] };

    found[status === FileCategoryStatus.APPLIED ? "applied" : "unsure"].push(name);
    names.set(fileId, found);
  }

  return names;
};

export const createCategory = async (userId: number, input: CreateCategoryInput) => {
  const teamId = await requireFilesTeam(userId, "files.manage");

  const [category] = await refuseTakenName(
    async () =>
      await db
        .insert(categories)
        .values({
          teamId,
          ...input,
        })
        .returning({
          id: categories.id,
        }),
  );

  await startCheckingUncategorized(teamId, category.id);

  return category.id;
};

export const updateCategory = async (
  userId: number,
  { id, name, description }: UpdateCategoryInput,
) => {
  const teamId = await requireFilesTeam(userId, "files.manage");

  const [updated] = await refuseTakenName(
    async () =>
      await db
        .update(categories)
        .set({
          name,
          description,
        })
        .where(and(eq(categories.id, id), eq(categories.teamId, teamId)))
        .returning({
          id: categories.id,
        }),
  );

  if (!updated) {
    throw notFound("Category not found");
  }

  await startCheckingUncategorized(teamId, id);
};

/** Puts a file in some categories and takes it out of others. The rest stay as they are, and as whoever set them left them. */
export const setFileCategories = async (
  userId: number,
  { id, add, remove }: SetFileCategoriesInput,
) => {
  const teamId = await requireFilesTeam(userId, "files.manage");
  const changes = [
    ...add.map((categoryId) => ({ categoryId, status: FileCategoryStatus.APPLIED })),
    ...remove.map((categoryId) => ({ categoryId, status: FileCategoryStatus.REMOVED })),
  ];

  await db.transaction(async (tx) => {
    const [file] = await tx
      .select({
        id: files.id,
      })
      .from(files)
      .where(and(eq(files.id, id), eq(files.teamId, teamId), isNull(files.deletedAt)))
      .for("no key update");

    if (!file) {
      throw notFound("File not found");
    }

    const known = await tx
      .select({
        id: categories.id,
      })
      .from(categories)
      .where(
        and(
          eq(categories.teamId, teamId),
          inArray(
            categories.id,
            changes.map(({ categoryId }) => categoryId),
          ),
        ),
      );

    if (known.length !== changes.length) {
      throw notFound("Category not found");
    }

    for (const { categoryId, status } of changes) {
      const decision = {
        status,
        setBy: FiledValueSetBy.PERSON,
      };

      await tx
        .insert(fileCategories)
        .values({
          fileId: id,
          categoryId,
          ...decision,
        })
        .onConflictDoUpdate({
          target: [fileCategories.fileId, fileCategories.categoryId],
          set: decision,
        });
    }
  });
};

const refuseTakenName = async <Result>(write: () => Promise<Result>) => {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: "The estate has a category with this name",
        userMessage: "There is already a category with this name.",
      });
    }

    throw error;
  }
};

const notFound = (message: string) =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message,
  });
