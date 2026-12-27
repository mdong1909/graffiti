import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FileCategoryStatus, FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { SQLWrapper } from "drizzle-orm";

import { db } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import { categories, fileCategories, files } from "../../../db/schema/index";
import { lockedTags, checkTerms } from "./administer-tags.server";
import { requireFilesTeam } from "./require-files-team.server";
import type { CreateCategoryInput, SetFileCategoriesInput, UpdateCategoryInput } from "./schema";
import { startCheckingFiles } from "./start-categorizing.server";

/** The team's categories by name. Every one, when `ids` is left out. */
export const findCategories = async (estateId: number, ids?: ReadonlyArray<string>) =>
  await db
    .select({
      id: categories.id,
      name: categories.name,
      aliases: categories.aliases,
      description: categories.description,
      filingRules: categories.filingRules,
      rulesEnabled: categories.rulesEnabled,
    })
    .from(categories)
    .where(and(eq(categories.estateId, estateId), ids && inArray(categories.id, [...ids])))
    .orderBy(asc(categories.name));

export type CategoryDetails = Awaited<ReturnType<typeof findCategories>>[number];

export type FileCategoryNames = {
  /** The ones it is in. */
  applied: Array<string>;
  terms?: Array<{ name: string; aliases: Array<string> }>;
  example?: string;
  /** The ones the AI isn't sure of. */
  unsure: Array<string>;
};

/** The names of the categories of each file that has some, by the file's id. */
export const findFileCategoryNames = async (fileIds: ReadonlyArray<string> | SQLWrapper) => {
  const rows = await db
    .select({
      fileId: fileCategories.fileId,
      name: categories.name,
      aliases: categories.aliases,
      status: fileCategories.status,
      example: fileCategories.example,
    })
    .from(fileCategories)
    .innerJoin(categories, eq(categories.id, fileCategories.categoryId))
    .where(inArray(fileCategories.fileId, fileIds))
    .orderBy(asc(categories.name));

  const names = new Map<string, FileCategoryNames>();

  for (const { fileId, name, status, example, aliases } of rows) {
    const found: FileCategoryNames = names.get(fileId) ?? { applied: [], unsure: [] };

    if (status === FileCategoryStatus.APPLIED) {
      (found.terms ??= []).push({ name, aliases });
    }
    if (example) {
      found.example = example;
    }
    if (status !== FileCategoryStatus.REMOVED) {
      found[status === FileCategoryStatus.APPLIED ? "applied" : "unsure"].push(name);
    }
    names.set(fileId, found);
  }

  return names;
};

export const createCategory = async (userId: number, input: CreateCategoryInput) => {
  const estateId = await requireFilesTeam(userId, "files.manage");

  const [category] = await refuseTakenName(
    async () =>
      await db.transaction(async (tx) => {
        checkTerms(input, await lockedTags(tx, estateId));
        return await tx
          .insert(categories)
          .values({
            estateId,
            ...input,
          })
          .returning({
            id: categories.id,
          });
      }),
  );

  await startCheckingFiles(estateId, category.id);

  return category.id;
};

export const updateCategory = async (
  userId: number,
  { id, name, aliases, description, filingRules, rulesEnabled }: UpdateCategoryInput,
) => {
  const estateId = await requireFilesTeam(userId, "files.manage");

  const hasNewQuestion = await refuseTakenName(
    async () =>
      await db.transaction(async (tx) => {
        const tags = await lockedTags(tx, estateId);
        const old = tags.find((tag) => tag.id === id);
        if (!old) {
          throw notFound("Category not found");
        }
        checkTerms(
          { name, aliases: aliases ?? old.aliases },
          tags.filter((tag) => tag.id !== id),
        );
        const [updated] = await tx
          .update(categories)
          .set({
            name,
            aliases,
            description,
            filingRules,
            rulesEnabled,
          })
          .where(and(eq(categories.id, id), eq(categories.estateId, estateId)))
          .returning();

        return getQuestion(updated) !== getQuestion(old);
      }),
  );

  if (hasNewQuestion) {
    await startCheckingFiles(estateId, id);
  }
};

/** Puts a file in some categories and takes it out of others. The rest stay as they are, and as whoever set them left them. */
export const setFileCategories = async (
  userId: number,
  { id, add, remove, description, example, ruleCategoryId }: SetFileCategoriesInput,
) => {
  const estateId = await requireFilesTeam(userId, "files.manage");
  if (description !== undefined && (await requireFilesTeam(userId, "files.tag")) !== estateId) {
    throw notFound("File not found");
  }
  const changes = [
    ...add.map((categoryId) => ({ categoryId, status: FileCategoryStatus.APPLIED })),
    ...remove.map((categoryId) => ({ categoryId, status: FileCategoryStatus.REMOVED })),
  ];

  await db.transaction(async (tx) => {
    const [file] = await tx
      .select({
        id: files.id,
        bidId: files.bidId,
      })
      .from(files)
      .where(and(eq(files.id, id), eq(files.estateId, estateId), isNull(files.deletedAt)))
      .for("no key update");

    if (!file || ((example || description !== undefined) && file.bidId !== null)) {
      throw notFound("File not found");
    }

    if (description !== undefined) {
      await tx
        .update(files)
        .set({
          description,
          descriptionSetBy: FiledValueSetBy.PERSON,
        })
        .where(eq(files.id, id));
    }
    const known = await tx
      .select({
        id: categories.id,
      })
      .from(categories)
      .where(
        and(
          eq(categories.estateId, estateId),
          inArray(
            categories.id,
            changes.map(({ categoryId }) => categoryId),
          ),
        ),
      );

    if (known.length !== changes.length) {
      throw notFound("Category not found");
    }

    if (ruleCategoryId && example) {
      const [target] = await tx
        .select()
        .from(categories)
        .where(and(eq(categories.id, ruleCategoryId), eq(categories.estateId, estateId)))
        .for("update");
      if (!target?.rulesEnabled || !add.includes(ruleCategoryId)) {
        throw notFound("No enabled category for this rule");
      }
      const rules = [...new Set([...target.filingRules, example])];
      if (rules.length > 8) {
        throw new AppError(AppErrorCode.ALREADY_EXISTS, {
          message: "Filing rule limit",
          userMessage: "This tag already has eight rules. Remove one in Estate settings first.",
        });
      }
      await tx
        .update(categories)
        .set({
          filingRules: rules,
        })
        .where(eq(categories.id, ruleCategoryId));
    }
    if (example !== undefined) {
      await tx
        .update(fileCategories)
        .set({
          example,
          decidedAt: new Date(),
        })
        .where(
          and(eq(fileCategories.fileId, id), eq(fileCategories.setBy, FiledValueSetBy.PERSON)),
        );
    }
    for (const { categoryId, status } of changes) {
      const decision = {
        status,
        setBy: FiledValueSetBy.PERSON,
        example: example ?? null,
        decidedAt: new Date(),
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

/** What the AI is asked about a tag. Its aliases aren't in it, and asking every file again is slow. */
const getQuestion = ({
  name,
  description,
  filingRules,
  rulesEnabled,
}: Pick<CategoryDetails, "name" | "description" | "filingRules" | "rulesEnabled">) =>
  JSON.stringify([name, description, filingRules, rulesEnabled]);

const refuseTakenName = async <Result>(write: () => Promise<Result>) => {
  try {
    return await write();
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new AppError(AppErrorCode.ALREADY_EXISTS, {
        message: "The estate has a tag with this name",
        userMessage: "There is already a tag with this name.",
      });
    }

    throw error;
  }
};

const notFound = (message: string) =>
  new AppError(AppErrorCode.NOT_FOUND, {
    message,
  });
