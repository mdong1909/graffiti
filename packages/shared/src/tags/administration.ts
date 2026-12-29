import { resolveTag, starterTags, tagKey, tagTerms } from "./vocabulary.ts";
import type { TagTerm } from "./vocabulary.ts";

type Tag = TagTerm & {
  id: string;
  description: string;
  filingRules?: ReadonlyArray<string>;
  rulesEnabled?: boolean;
};

export const aliasConflict = (candidate: TagTerm, others: ReadonlyArray<TagTerm>) => {
  const keys = new Set(tagTerms(candidate).map(tagKey));
  for (const other of others) {
    const conflict = tagTerms(other).find((term) => keys.has(tagKey(term)));
    if (conflict) {
      return `“${conflict}” already belongs to “${other.name}”. Remove the overlapping alias or merge the tags.`;
    }
  }
  return null;
};

/**
 * A renamed tag's aliases. A starter tag keeps its old name as one, because the AI still suggests that name and would
 * otherwise add the tag again.
 */
export const aliasesAfterRename = (
  oldName: string,
  { name, aliases }: { name: string; aliases: ReadonlyArray<string> },
) => {
  const isKnown = tagTerms({ name, aliases }).some((term) => tagKey(term) === tagKey(oldName));

  return isKnown || aliases.length >= MAX_ALIASES || !resolveTag(starterTags, oldName)
    ? [...aliases]
    : [...aliases, oldName];
};

/** The suggested aliases that can be saved: none that another tag has, or that the AI uses for a starter tag. */
export const pickFreeAliases = (
  name: string,
  suggested: ReadonlyArray<string>,
  tags: ReadonlyArray<TagTerm>,
) => {
  const ownStarter = resolveTag(starterTags, name);
  const taken = [...tags, ...starterTags.filter((starter) => starter !== ownStarter)];
  const seen = new Set(tagTerms({ name }).map(tagKey));
  const free: Array<string> = [];

  for (const alias of suggested.map((each) => each.trim())) {
    const isValid = alias !== "" && alias.length <= MAX_ALIAS_LENGTH && !alias.includes(",");

    if (isValid && !seen.has(tagKey(alias)) && !aliasConflict({ name: alias }, taken)) {
      seen.add(tagKey(alias));
      free.push(alias);
    }
  }

  return free.slice(0, MAX_SUGGESTED_ALIASES);
};

export const tagVersion = (tag: Tag) =>
  JSON.stringify([
    tag.id,
    tag.name,
    tag.description,
    tag.aliases ?? [],
    tag.filingRules ?? [],
    tag.rulesEnabled ?? true,
  ]);

export const planTagMerge = (source: Tag, target: Tag, all: ReadonlyArray<Tag>) => {
  const terms = new Map<string, string>();
  const defaults = new Set(tagTerms({ name: target.name }).map(tagKey));
  for (const term of [...(target.aliases ?? []), ...tagTerms(source)]) {
    const key = tagKey(term);
    if (!defaults.has(key) && !terms.has(key)) {
      terms.set(key, term);
    }
  }
  const aliases = [...terms.values()];
  const filingRules = [...new Set([...(target.filingRules ?? []), ...(source.filingRules ?? [])])];
  let error = aliasConflict(
    { name: target.name, aliases },
    all.filter((tag) => tag.id !== source.id && tag.id !== target.id),
  );
  if (source.id === target.id) {
    error = "Choose two different tags.";
  } else if (aliases.length > MAX_ALIASES || aliases.some((term) => term.includes(","))) {
    error = "Edit the aliases first. The combined list can have up to 12 entries without commas.";
  } else if (filingRules.length > 8) {
    error = "Reduce the combined filing rules to eight or fewer first.";
  } else if (
    source.filingRules?.length &&
    (source.rulesEnabled ?? true) !== (target.rulesEnabled ?? true)
  ) {
    error = "Match the filing rule settings on both tags first to avoid changing which rules run.";
  }
  return {
    aliases,
    filingRules,
    error,
  };
};

const MAX_ALIASES = 12;
const MAX_SUGGESTED_ALIASES = 5;
const MAX_ALIAS_LENGTH = 60;
