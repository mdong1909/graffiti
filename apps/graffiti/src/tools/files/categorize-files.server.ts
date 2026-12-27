import type { AskClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import { isPhotoType } from "@graffiti/shared/files/file-types.ts";
import {
  FileCategoryStatus,
  FiledValueSetBy,
  FileVersionKind,
} from "@graffiti/shared/records/enums.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, asc, desc, eq, gt, inArray, isNull, ne, notExists } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { categories, fileCategories, files, fileVersions } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { lockVendorNames } from "../vendors/find-or-create-vendor.server";
import { findCategories } from "./categories.server";
import type { CategoryDetails } from "./categories.server";
import {
  buildQuestions,
  findExamples,
  hasInvoiceHeading,
  ruleMatches,
} from "./filing-evidence.server";
import type { Evidence } from "./filing-evidence.server";
import { filePolicy } from "./policy-vendors.server";
import type { FileSample } from "./sample";
import { readSample } from "./sample.server";
import { describeVocabulary, ensureSuggestedTags } from "./tag-vocabulary.server";

type Answers = {
  /** It asked about every category the estate has. */
  asksAll: boolean;
  /** The names of the ones the file was put in. */
  applied: ReadonlyArray<string>;
  isUnsure: boolean;
};

type CategorizeFileOptions = {
  fileId: string;
  /** Only these. Every one the estate has, when left out or when the AI never got through them all. */
  categoryIds?: ReadonlyArray<string>;
  /** What a run whose answers are saved found, when `categoryIds` are what is left of it. */
  soFar?: Answers;
  extract?: (sample: FileSample, vocabulary: string) => Promise<Evidence>;
  ask: AskClefFlash;
};

/** Has the AI say which categories a file is in, from the sample of its newest upload. What a person decided stays. */
export const categorizeFile = async ({
  fileId,
  categoryIds,
  soFar,
  ask,
  extract,
}: CategorizeFileOptions) => {
  const [file] = await db
    .select({
      estateId: files.estateId,
      name: files.name,
      checkedAt: files.categoriesCheckedAt,
    })
    .from(files)
    .where(and(eq(files.id, fileId), isNull(files.deletedAt), isNull(files.bidId)));

  if (!file) {
    return;
  }
  const upload = await findNewestUpload(db, fileId);
  const sample = upload?.sampleKey ? await readSample(upload.sampleKey) : null;

  if (!sample) {
    if (categoryIds === undefined) {
      await recordCategorizingFailed(fileId);
    }

    return;
  }

  const only = file.checkedAt || soFar ? categoryIds : undefined;
  const asked = await findCategories(file.estateId, only);

  if (asked.length === 0 && (!extract || categoryIds)) {
    return;
  }

  const examples = await findExamples(file.estateId, fileId, sample.text.slice(0, 600));
  const overflow = new Set<string>();
  const evidence =
    extract && !categoryIds
      ? await extract(sample, describeVocabulary(asked, examples, overflow)).catch(() => {
          logger.warn(
            { fileId },
            "Document details unavailable. Continuing with category scoring.",
          );
          return null;
        })
      : null;
  const checks = evidence?.tags
    ? asked.filter((tag) => overflow.has(tag.id) || (tag.rulesEnabled && tag.filingRules.length))
    : asked;
  const questionsToAsk = buildQuestions(checks, examples, evidence, sample.pictures.length > 0);
  const scores =
    questionsToAsk.size === 0
      ? new Map<string, number>()
      : await ask({
          ...sample,
          questions: questionsToAsk,
        }).catch((error: unknown) => {
          // Nobody is told, and the file looks like one that fits nowhere.
          logger.error({ err: error, fileId }, "The AI failed to categorize a file");

          throw error;
        });

  logger.info(
    { fileId, scores: Object.fromEntries(asked.map(({ id, name }) => [name, scores.get(id)])) },
    "The AI scored a file's categories",
  );

  const { left, found } = await db.transaction(async (tx) => {
    if (evidence?.kind === "issued_policy") {
      await lockVendorNames(tx, file.estateId);
    }
    // The same lock a person's change takes, so neither writes over what the other hasn't seen.
    const [current] = await tx
      .select()
      .from(files)
      .where(
        and(
          eq(files.id, fileId),
          eq(files.estateId, file.estateId),
          isNull(files.deletedAt),
          isNull(files.bidId),
        ),
      )
      .for("no key update");

    // Replaced while the AI read it: the newer upload has a run of its own.
    if (!current || (await findNewestUpload(tx, fileId))?.id !== upload.id) {
      return { left: [], found: undefined };
    }

    const questions = await findQuestionsNow(
      tx,
      asked.map(({ id }) => id),
    );
    const isCurrent = (category: CategoryDetails) =>
      questions.get(category.id) === questionVersion(category);

    const valid = asked.filter(isCurrent);
    const matches = valid.filter((category) => ruleMatches(category, scores));
    const monthly =
      evidence?.kind === "monthly_invoice_submission" ||
      hasInvoiceHeading(sample.text) ||
      (scores.get("invoice-cover") ?? 0) >= 0.85;
    const left = asked.filter((category) => !isCurrent(category)).map(({ id }) => id);
    // A renamed alias or rule can affect the whole selection, including the monthly default.
    if ((monthly || evidence?.tags) && left.length > 0) {
      return { left, found: undefined };
    }
    const defaults =
      monthly && matches.length === 0
        ? valid.filter((tag) => tag.monthlyInvoiceDefault && tag.rulesEnabled)
        : [];
    const routed = monthly && (matches.length > 0 || defaults.length > 0);
    const selected = await ensureSuggestedTags(
      tx,
      file.estateId,
      valid,
      evidence?.tags ? (routed ? ["Invoice"] : evidence.tags) : [],
    );
    const decisions = await tx
      .select({
        categoryId: fileCategories.categoryId,
      })
      .from(fileCategories)
      .where(
        and(eq(fileCategories.fileId, fileId), eq(fileCategories.setBy, FiledValueSetBy.PERSON)),
      );
    const fixed = new Set(decisions.map((row) => row.categoryId));
    const answers = valid
      .filter((category) => !fixed.has(category.id))
      .map((category) => {
        const applied = { category, status: FileCategoryStatus.APPLIED };
        if (matches.includes(category) || defaults.includes(category)) {
          return applied;
        }
        if (selected.has(category.id)) {
          return applied;
        }
        const scored = !evidence?.tags || overflow.has(category.id);
        return {
          category,
          status: !routed && scored ? getStatus(scores.get(category.id) ?? 0) : null,
        };
      });
    const notes = matches
      .filter((category) => !fixed.has(category.id))
      .map((category) => "Estate rule matched " + category.name);
    for (const tag of defaults) {
      if (!fixed.has(tag.id)) {
        notes.push("Monthly invoice submission filed under " + tag.name);
      }
    }
    // The immutable activity log must not contain amounts, policy dates or extracted parties.
    const policyDetails =
      evidence?.kind === "issued_policy" ? await filePolicy(tx, current, evidence, scores) : null;
    if (evidence?.kind === "comparison") {
      notes.push("Comparison only. Check vendors before linking.");
    }
    if (valid.some((category) => examples.has(category.id))) {
      notes.push("Used this estate’s confirmed examples");
    }

    const removed = answers.flatMap(({ category, status }) =>
      status === null ? [category.id] : [],
    );
    if (removed.length) {
      await tx
        .delete(fileCategories)
        .where(
          and(
            eq(fileCategories.fileId, fileId),
            inArray(fileCategories.categoryId, removed),
            eq(fileCategories.setBy, FiledValueSetBy.AI),
          ),
        );
    }
    for (const { category, status } of answers) {
      if (status !== null) {
        await saveAnswer(tx, {
          fileId,
          categoryId: category.id,
          status,
        });
      }
    }

    // Not checked until the reworded ones are answered too, which can fail.
    await tx
      .update(files)
      .set({
        ...(categoryIds === undefined && {
          ...(evidence?.description &&
            current.descriptionSetBy !== FiledValueSetBy.PERSON &&
            (current.descriptionSetBy === FiledValueSetBy.AI || !current.description) && {
              description: evidence.description,
              descriptionSetBy: FiledValueSetBy.AI,
            }),
          filingPattern: evidence?.pattern ?? current.filingPattern,
          filingNotes: [...notes, policyDetails].filter(Boolean).join(" · ") || null,
        }),
        categoriesCheckedAt: left.length > 0 ? null : new Date(),
      })
      .where(eq(files.id, fileId));

    const answered: Answers = {
      asksAll: soFar?.asksAll ?? only === undefined,
      applied: [
        ...(soFar?.applied ?? []),
        ...answers.flatMap(({ category, status }) =>
          status === FileCategoryStatus.APPLIED ? category.name : [],
        ),
      ],
      isUnsure:
        (soFar?.isUnsure ?? false) ||
        answers.some(({ status }) => status === FileCategoryStatus.UNSURE),
    };
    const { applied, isUnsure, asksAll } = answered;

    // Said once, when nothing is left to ask. "None fit" is only true of every category at once, and a check of a new
    // one would say it for each file.
    if (left.length === 0 && (applied.length > 0 || isUnsure || asksAll)) {
      await recordEvent(tx, {
        kind: "files.categorized",
        estateId: file.estateId,
        actor: null,
        thingId: fileId,
        data: {
          title: file.name,
          categories: [...applied],
          isUnsure,
          ...(notes.length > 0 && { reason: notes.join(" · ") }),
        },
      });
    }

    return { left, found: answered };
  });

  // Asked again here, because the check that rewording starts skips a file this run put in another category.
  if (left.length > 0) {
    if (!found) {
      await categorizeFile({ fileId, ask, extract });
      return;
    }
    await categorizeFile({ fileId, categoryIds: left, soFar: found, ask });
  }
};

/** Says in a file's log that the AI gave no answer. A photo's says nothing, because the AI never reads one. */
export const recordCategorizingFailed = async (fileId: string) => {
  await db.transaction(async (tx) => {
    const [file] = await tx
      .select({
        estateId: files.estateId,
        name: files.name,
        contentType: files.contentType,
      })
      .from(files)
      .where(and(eq(files.id, fileId), isNull(files.deletedAt)));

    if (!file || isPhotoType(file.contentType)) {
      return;
    }

    await recordEvent(tx, {
      kind: "files.categorizingFailed",
      estateId: file.estateId,
      actor: null,
      thingId: fileId,
      data: {
        title: file.name,
      },
    });
  });
};

/** The next files, after `afterId`, that are in no category and wait for nobody to check one. */
export const findUncategorizedFileIds = async ({
  estateId,
  afterId,
  limit,
}: {
  estateId: number;
  afterId: string;
  limit: number;
}) => {
  const rows = await db
    .select({
      id: files.id,
    })
    .from(files)
    .where(
      and(
        eq(files.estateId, estateId),
        gt(files.id, afterId),
        isNull(files.bidId),
        isNull(files.deletedAt),
        notExists(
          db
            .select({
              id: fileCategories.fileId,
            })
            .from(fileCategories)
            .where(
              and(
                eq(fileCategories.fileId, files.id),
                ne(fileCategories.status, FileCategoryStatus.REMOVED),
              ),
            ),
        ),
      ),
    )
    .orderBy(asc(files.id))
    .limit(limit);

  return rows.map(({ id }) => id);
};

// From four of the estate's files. Their right categories scored about 0.8 or more and the wrong ones up to 0.31, once
// 0.7 where two descriptions overlapped.
const APPLIED_FROM = 0.75;
const UNSURE_FROM = 0.4;

const getStatus = (score: number) => {
  if (score >= APPLIED_FROM) {
    return FileCategoryStatus.APPLIED;
  }

  return score >= UNSURE_FROM ? FileCategoryStatus.UNSURE : null;
};

const questionVersion = ({
  name,
  aliases,
  description,
  filingRules,
  rulesEnabled,
  monthlyInvoiceDefault,
}: CategoryDetails) =>
  JSON.stringify([name, aliases, description, filingRules, rulesEnabled, monthlyInvoiceDefault]);

/** What each category would be asked now. Locked, so none is reworded before the answers are saved. */
const findQuestionsNow = async (tx: Tx, categoryIds: ReadonlyArray<string>) => {
  const rows = await tx
    .select({
      id: categories.id,
      name: categories.name,
      aliases: categories.aliases,
      description: categories.description,
      filingRules: categories.filingRules,
      monthlyInvoiceDefault: categories.monthlyInvoiceDefault,
      rulesEnabled: categories.rulesEnabled,
    })
    .from(categories)
    .where(inArray(categories.id, [...categoryIds]))
    .orderBy(asc(categories.id))
    .for("share");

  return new Map(rows.map((category) => [category.id, questionVersion(category)]));
};

const findNewestUpload = async (tx: Pick<Tx, "select">, fileId: string) => {
  const [upload] = await tx
    .select({
      id: fileVersions.id,
      sampleKey: fileVersions.sampleKey,
    })
    .from(fileVersions)
    .where(and(eq(fileVersions.fileId, fileId), eq(fileVersions.kind, FileVersionKind.UPLOADED)))
    .orderBy(desc(fileVersions.createdAt))
    .limit(1);

  return upload;
};

const saveAnswer = async (
  tx: Tx,
  {
    fileId,
    categoryId,
    status,
  }: { fileId: string; categoryId: string; status: FileCategoryStatus },
) => {
  await tx
    .insert(fileCategories)
    .values({
      fileId,
      categoryId,
      status,
      setBy: FiledValueSetBy.AI,
    })
    .onConflictDoUpdate({
      target: [fileCategories.fileId, fileCategories.categoryId],
      set: {
        status,
      },
      setWhere: eq(fileCategories.setBy, FiledValueSetBy.AI),
    });
};
