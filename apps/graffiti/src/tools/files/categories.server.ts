import type { AskGemma } from "@graffiti/server/ai/gemma.ts";
import { describeNewTag } from "@graffiti/server/tags/describe-new-tag.ts";
import { hasPermission } from "@graffiti/shared/constants/permissions.ts";
import { AppError, AppErrorCode } from "@graffiti/shared/errors/app-error.ts";
import { FileCategoryStatus, FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { aliasesAfterRename, pickFreeAliases } from "@graffiti/shared/tags/administration.ts";
import { pickTagColor } from "@graffiti/shared/tags/colors.ts";
import { and, asc, eq, inArray, isNotNull, isNull } from "drizzle-orm";
import type { SQLWrapper } from "drizzle-orm";

import { db } from "../../../db/client";
import { isUniqueViolation } from "../../../db/errors";
import { categories, fileCategories, files } from "../../../db/schema/index";
import { getActiveMembership } from "../../server/team/get-active-team";
import { lockedTags, checkTerms } from "./administer-tags.server";
import { requireFilesTeam } from "./require-files-team.server";
import { findNewestUpload, readSample, sampleFingerprint } from "./sample.server";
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
      color: categories.color,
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

/** Adds a tag. It needs only a name: `ask` has the AI write the description and aliases that are left out. */
export const createCategory = async (
  userId: number,
  input: CreateCategoryInput,
  ask?: AskGemma,
) => {
  const estateId = await requireFilesTeam(userId, "files.manage");

  if (input.filingRules?.length || input.rulesEnabled === false) {
    await requireRuleAdmin(userId, estateId);
  }
  // Asked before the tags are locked, so nobody else's change waits for the AI.
  const { description, aliases } =
    input.description === undefined
      ? await describe(estateId, input, ask)
      : { description: input.description, aliases: [] };
  const [category] = await refuseTakenName(
    async () =>
      await db.transaction(async (tx) => {
        const tags = await lockedTags(tx, estateId);
        checkTerms(input, tags);
        return await tx
          .insert(categories)
          .values({
            estateId,
            ...input,
            description,
            aliases: input.aliases ?? pickFreeAliases(input.name, aliases, tags),
            color: input.color ?? pickTagColor(tags.map(({ color }) => color)),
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
  { id, name, aliases, description, filingRules, rulesEnabled, color }: UpdateCategoryInput,
) => {
  const estateId = await requireFilesTeam(userId, "files.manage");

  if (filingRules !== undefined || rulesEnabled !== undefined) {
    await requireRuleAdmin(userId, estateId);
  }
  const hasNewQuestion = await refuseTakenName(
    async () =>
      await db.transaction(async (tx) => {
        const tags = await lockedTags(tx, estateId);
        const old = tags.find((tag) => tag.id === id);
        if (!old) {
          throw notFound("Category not found");
        }
        const nextAliases = aliasesAfterRename(old.name, {
          name,
          aliases: aliases ?? old.aliases,
        });
        checkTerms(
          { name, aliases: nextAliases },
          tags.filter((tag) => tag.id !== id),
        );
        const [updated] = await tx
          .update(categories)
          .set({
            name,
            aliases: nextAliases,
            description,
            filingRules,
            rulesEnabled,
            color,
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
  { id, add, remove, description, editToken, undoToken }: SetFileCategoriesInput,
) => {
  const estateId = await requireFilesTeam(userId, "files.manage");
  if (description !== undefined && (await requireFilesTeam(userId, "files.tag")) !== estateId) {
    throw notFound("File not found");
  }
  const changes = [
    ...add.map((categoryId) => ({ categoryId, status: FileCategoryStatus.APPLIED })),
    ...remove.map((categoryId) => ({ categoryId, status: FileCategoryStatus.REMOVED })),
  ];

  const legacy = changes.length ? await legacyFingerprint(estateId, id) : null;
  await db.transaction(async (tx) => {
    const [file] = await tx
      .select({
        id: files.id,
        bidId: files.bidId,
        filingPattern: files.filingPattern,
        fingerprint: files.tagFingerprint,
        undo: files.tagUndo,
        predictions: files.tagPredictions,
      })
      .from(files)
      .where(and(eq(files.id, id), eq(files.estateId, estateId), isNull(files.deletedAt)))
      .for("no key update");

    if (!file || (description !== undefined && file.bidId !== null)) {
      throw notFound("File not found");
    }

    if (undoToken) {
      const undo = file.undo;
      if (!undo || undo.actor !== userId || undo.token !== undoToken) {
        throw notFound("This edit is no longer current");
      }
      const current = await tx
        .select()
        .from(fileCategories)
        .where(and(eq(fileCategories.fileId, id), inArray(fileCategories.categoryId, undo.ids)));
      if (current.length !== undo.ids.length || current.some((v) => v.reviewerId !== userId)) {
        throw notFound("Tags have changed");
      }
      await tx
        .delete(fileCategories)
        .where(and(eq(fileCategories.fileId, id), inArray(fileCategories.categoryId, undo.ids)));
      if (undo.rows.length) {
        await tx.insert(fileCategories).values(
          undo.rows.map((row) => ({
            ...row,
            fileId: id,
            decidedAt: row.decidedAt ? new Date(row.decidedAt) : null,
          })),
        );
      }
      await tx
        .update(files)
        .set({
          tagUndo: null,
        })
        .where(eq(files.id, id));
      return;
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

    if (!changes.length) {
      return;
    }
    const ids = known.map((row) => row.id);
    const prior = await tx
      .select()
      .from(fileCategories)
      .where(and(eq(fileCategories.fileId, id), inArray(fileCategories.categoryId, ids)));
    await tx
      .update(files)
      .set({
        ...(legacy &&
          !file.fingerprint &&
          (await findNewestUpload(tx, id))?.id === legacy.uploadId && {
            tagFingerprint: legacy.fingerprint,
          }),
        tagUndo: editToken
          ? {
              actor: userId,
              token: editToken,
              ids,
              rows: prior.map(
                ({
                  categoryId,
                  status,
                  setBy,
                  example,
                  reviewerId,
                  baseline,
                  adjustment,
                  decidedAt,
                }) => ({
                  categoryId,
                  status,
                  setBy,
                  example,
                  reviewerId,
                  baseline,
                  adjustment,
                  decidedAt: decidedAt?.toISOString() ?? null,
                }),
              ),
            }
          : null,
      })
      .where(eq(files.id, id));
    for (const { categoryId, status } of changes) {
      const prediction = file.predictions?.find((item) => item.id === categoryId);
      const decision = {
        status,
        setBy: FiledValueSetBy.PERSON,
        example: file.bidId ? null : file.filingPattern,
        reviewerId: userId,
        baseline: prediction?.rule ? null : (prediction?.baseline ?? null),
        adjustment: prediction?.rule ? null : (prediction?.adjustment ?? null),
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

// Changing a rule affects future uploads. Do not start an estate-wide historical review.
const getQuestion = ({ name, description }: Pick<CategoryDetails, "name" | "description">) =>
  JSON.stringify([name, description]);

const describe = async (estateId: number, input: CreateCategoryInput, ask?: AskGemma) => {
  const tags = await findCategories(estateId);
  // Said now, not after a wait for the AI.
  checkTerms(input, tags);

  return await describeNewTag(
    input.name,
    tags.map(({ name }) => name),
    ask,
  );
};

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

const requireRuleAdmin = async (userId: number, estateId: number) => {
  const reader = await getActiveMembership(userId);
  if (!reader || reader.estateId !== estateId || !hasPermission(reader, "estate.manage")) {
    throw new AppError(AppErrorCode.UNAUTHORIZED);
  }
};

// Files tagged before fingerprinting keep a sample. Read it outside the file lock.
const legacyFingerprint = async (estateId: number, fileId: string) => {
  const [row] = await db
    .select({
      id: files.id,
    })
    .from(files)
    .where(
      and(
        eq(files.estateId, estateId),
        eq(files.id, fileId),
        isNull(files.tagFingerprint),
        isNotNull(files.filingPattern),
        isNull(files.bidId),
        isNull(files.deletedAt),
      ),
    );
  if (!row) {
    return null;
  }
  const upload = await findNewestUpload(db, fileId);
  if (!upload?.sampleKey) {
    return null;
  }
  const sample = await readSample(upload.sampleKey).catch(() => null);
  return sample ? { uploadId: upload.id, fingerprint: sampleFingerprint(sample) } : null;
};
