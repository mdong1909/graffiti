import type { AskClefFlash } from "@graffiti/server/ai/clef-flash.ts";
import { isPhotoType, PDF_TYPE } from "@graffiti/shared/files/file-types.ts";
import { FileCategoryStatus, FiledValueSetBy } from "@graffiti/shared/records/enums.ts";
import { tagStatus } from "@graffiti/shared/tags/learning.ts";
import { resolveSuggestedTag, resolveTag, starterTags } from "@graffiti/shared/tags/vocabulary.ts";
import { logger } from "@graffiti/shared/utils/logger.ts";
import { and, asc, eq, gt, inArray, isNotNull, isNull, notExists } from "drizzle-orm";

import { db } from "../../../db/client";
import type { Tx } from "../../../db/client";
import { categories, fileCategories, files } from "../../../db/schema/index";
import { recordEvent } from "../../server/events/record-event";
import { lockVendorNames } from "../vendors/find-or-create-vendor.server";
import { findCategories } from "./categories.server";
import type { CategoryDetails } from "./categories.server";
import { buildQuestions, ruleMatches } from "./filing-evidence.server";
import type { Evidence } from "./filing-evidence.server";
import { filePolicy } from "./policy-vendors.server";
import type { FileSample } from "./sample";
import { findNewestUpload, readSample, sampleFingerprint } from "./sample.server";
import { adjustmentsFor } from "./tag-learning.server";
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

  const fingerprint = sampleFingerprint(sample);
  const overflow = new Set<string>();
  const evidence =
    extract && !categoryIds
      ? await extract(sample, describeVocabulary(asked, overflow)).catch(() => {
          logger.warn(
            { fileId },
            "Document details unavailable. Continuing with category scoring.",
          );
          return null;
        })
      : null;
  const candidates = new Set<string>();
  const starters = new Map<string, CategoryDetails>();
  for (const name of evidence?.tags ?? []) {
    const known = resolveSuggestedTag(asked, name);
    const starter = resolveTag(starterTags, name);
    if (known) {
      candidates.add(known.id);
    } else if (starter) {
      starters.set(starter.name, {
        id: "candidate-" + starter.name,
        name: starter.name,
        description: "Documents about " + starter.name,
        aliases: [],
        filingRules: [],
        rulesEnabled: false,
        color: "blue",
      });
    }
  }
  // Recover tags missed by Gemma, but only ask Clef about evidence with independent support.
  const supported = evidence?.tags
    ? await adjustmentsFor(db, file.estateId, fileId, evidence.pattern, fingerprint)
    : null;
  const checks = evidence?.tags
    ? asked.filter(
        (tag) =>
          candidates.has(tag.id) ||
          (supported?.get(tag.id) ?? 0) > 0 ||
          overflow.has(tag.id) ||
          (tag.rulesEnabled && tag.filingRules.length),
      )
    : asked;
  const questionsToAsk = buildQuestions([...checks, ...starters.values()], evidence);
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
    const left = asked.filter((category) => !isCurrent(category)).map(({ id }) => id);
    // A renamed alias or rule can affect the entire set of suggested tags.
    if (evidence?.tags && left.length > 0) {
      return { left, found: undefined };
    }
    const verified = [...starters.values()].filter((tag) => (scores.get(tag.id) ?? 0) >= 0.5);
    await ensureSuggestedTags(
      tx,
      file.estateId,
      valid,
      verified.map((t) => t.name),
    );
    for (const tag of verified) {
      const added = valid.find((row) => row.name === tag.name);
      if (added) {
        scores.set(added.id, scores.get(tag.id) ?? 0);
        candidates.add(added.id);
      }
    }
    const pattern = evidence?.pattern ?? current.filingPattern;
    const adjustments =
      pattern && (!supported || [...supported.values()].some((score) => score !== 0))
        ? await adjustmentsFor(tx, file.estateId, fileId, pattern, fingerprint)
        : new Map<string, number>();
    if (pattern && !current.filingPattern) {
      await tx
        .update(fileCategories)
        .set({
          example: pattern,
        })
        .where(
          and(
            eq(fileCategories.fileId, fileId),
            eq(fileCategories.setBy, "PERSON"),
            isNotNull(fileCategories.reviewerId),
            isNull(fileCategories.example),
          ),
        );
    }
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
      .filter((tag) => !fixed.has(tag.id))
      .map((category) => {
        const baseline = scores.get(category.id) ?? 0;
        const rule = matches.includes(category);
        const adjustment =
          rule || !scores.has(category.id) ? 0 : (adjustments.get(category.id) ?? 0);
        const status = rule ? FileCategoryStatus.APPLIED : tagStatus(baseline + adjustment);
        return { category, status, baseline, adjustment, rule };
      });
    const predictions = answers
      .filter(({ category }) => scores.has(category.id))
      .map(({ category, status, baseline, adjustment, rule }) => ({
        id: category.id,
        candidate: candidates.has(category.id),
        baseline,
        adjustment,
        rule,
        result: status,
      }));
    const notes = matches
      .filter((category) => !fixed.has(category.id))
      .map((category) => "Estate rule matched " + category.name);
    // The immutable activity log must not contain amounts, policy dates or extracted parties.
    const policyDetails =
      evidence?.kind === "issued_policy" ? await filePolicy(tx, current, evidence, scores) : null;
    if (evidence?.kind === "comparison") {
      notes.push("Comparison only. Check vendors before linking.");
    }
    if (answers.some((answer) => answer.adjustment !== 0)) {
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
          filingPattern: pattern,
          tagFingerprint: fingerprint,
          filingNotes: [...notes, policyDetails].filter(Boolean).join(" · ") || null,
        }),
        tagPredictions: [
          ...(current.tagPredictions ?? []).filter(
            (p) => fixed.has(p.id) || (only !== undefined && !only.includes(p.id)),
          ),
          ...predictions,
        ],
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

/** The next PDFs, after `afterId`, with no answer yet about this category, from the AI or a person. */
export const findFileIdsWithoutAnswer = async ({
  estateId,
  categoryId,
  afterId,
  limit,
}: {
  estateId: number;
  categoryId: string;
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
        eq(files.contentType, PDF_TYPE),
        isNull(files.bidId),
        isNull(files.deletedAt),
        notExists(
          db
            .select({
              id: fileCategories.fileId,
            })
            .from(fileCategories)
            .where(
              and(eq(fileCategories.fileId, files.id), eq(fileCategories.categoryId, categoryId)),
            ),
        ),
      ),
    )
    .orderBy(asc(files.id))
    .limit(limit);

  return rows.map(({ id }) => id);
};

const questionVersion = ({
  name,
  aliases,
  description,
  filingRules,
  rulesEnabled,
}: Omit<CategoryDetails, "color">) =>
  JSON.stringify([name, aliases, description, filingRules, rulesEnabled]);

/** What each category would be asked now. Locked, so none is reworded before the answers are saved. */
const findQuestionsNow = async (tx: Tx, categoryIds: ReadonlyArray<string>) => {
  const rows = await tx
    .select({
      id: categories.id,
      name: categories.name,
      aliases: categories.aliases,
      description: categories.description,
      filingRules: categories.filingRules,
      rulesEnabled: categories.rulesEnabled,
    })
    .from(categories)
    .where(inArray(categories.id, [...categoryIds]))
    .orderBy(asc(categories.id))
    .for("share");

  return new Map(rows.map((category) => [category.id, questionVersion(category)]));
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
