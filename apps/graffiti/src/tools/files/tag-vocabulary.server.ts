import { resolveTag, starterTags, tagKey, tagTerms } from "@graffiti/shared/tags/vocabulary.ts";
import { and, eq, sql } from "drizzle-orm";

import type { Tx } from "../../../db/client";
import { categories } from "../../../db/schema/index";
import type { CategoryDetails } from "./categories.server";

export const describeVocabulary = (
  tags: Array<CategoryDetails>,
  examples: Map<string, Array<string>>,
  overflow?: Set<string>,
) => {
  const entries = [...tags].sort((a, b) => Number(examples.has(b.id)) - Number(examples.has(a.id)));
  const included = entries.slice(0, 80);
  for (const tag of entries.slice(included.length)) {
    overflow?.add(tag.id);
  }
  const terms = included.map((tag) => ({
    names: tagTerms(tag).slice(0, 5),
    meaning: tag.description.slice(0, 100),
    examples: examples.get(tag.id),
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
    const existing = resolveTag(known, value);
    if (existing) {
      selected.add(existing.id);
      continue;
    }
    const starter = resolveTag(starterTags, value);
    if (
      !starter ||
      known.some((tag) => tagTerms(tag).some((term) => tagKey(term) === tagKey(starter.name)))
    ) {
      continue;
    }
    await tx
      .insert(categories)
      .values({
        estateId,
        name: starter.name,
        description: "Documents about " + starter.name,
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
