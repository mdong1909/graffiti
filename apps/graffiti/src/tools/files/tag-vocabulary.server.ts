import { aliasConflict } from "@graffiti/shared/tags/administration.ts";
import { pickTagColor } from "@graffiti/shared/tags/colors.ts";
import {
  resolveSuggestedTag,
  resolveTag,
  starterTags,
  tagKey,
  tagTerms,
} from "@graffiti/shared/tags/vocabulary.ts";
import { and, eq, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { categories } from "../../../db/schema/index";
import type { CategoryDetails } from "./categories.server";

export const describeVocabulary = (tags: Array<CategoryDetails>, overflow?: Set<string>) => {
  const entries = tags;
  const included = entries.slice(0, 80);
  for (const tag of entries.slice(included.length)) {
    overflow?.add(tag.id);
  }
  const terms = included.map((tag) => ({
    names: tagTerms(tag).slice(0, 5),
    meaning: tag.description.slice(0, 100),
  }));
  return JSON.stringify({ terms, defaults: starterTags.map((tag) => tag.name) });
};

export const ensureSuggestedTags = async (
  tx: Tx,
  estateId: number,
  known: Array<CategoryDetails>,
  suggestions: Array<string>,
) => {
  const selected = new Set<string>();
  for (const value of [...suggestions].sort()) {
    const existing = resolveSuggestedTag(known, value);
    if (existing) {
      selected.add(existing.id);
      continue;
    }
    const starter = resolveTag(starterTags, value);
    if (!starter || aliasConflict(starter, known)) {
      continue;
    }
    await tx
      .insert(categories)
      .values({
        estateId,
        name: starter.name,
        description: "Documents about " + starter.name,
        color: pickTagColor(known.map(({ color }) => color)),
      })
      .onConflictDoNothing();
    const [tag] = await tx
      .select()
      .from(categories)
      .where(
        and(
          eq(categories.estateId, estateId),
          sql`lower(${categories.name}) = ${tagKey(starter.name)}`,
        ),
      );
    if (tag) {
      known.push(tag);
      selected.add(tag.id);
    }
  }
  return selected;
};
