export type TagTerm = { name: string; aliases?: ReadonlyArray<string> };

export const tagKey = (name: string) => name.trim().replaceAll(/\s+/g, " ").toLowerCase();

const commonAliases = new Map<string, Array<string>>([
  ["lifts", ["Lift", "Elevator", "Elevators"]],
  ["errors & omissions", ["E&O", "Errors and omissions"]],
  ["r&r", ["Repairs and repainting", "Repair and repainting", "Repairs & repainting"]],
  ["invoice", ["Invoices"]],
  ["cleaning", ["Housekeeping", "Janitorial"]],
  ["landscaping", ["Gardening"]],
  ["quotation", ["Quote", "Quotes", "Quotations"]],
]);

export const tagTerms = ({ name, aliases }: TagTerm) => [
  name,
  ...(aliases ?? []),
  ...(commonAliases.get(tagKey(name)) ?? []),
];

export const resolveTag = <T extends TagTerm>(tags: ReadonlyArray<T>, value: string) => {
  const key = tagKey(value);
  const exact = tags.find(({ name }) => tagKey(name) === key);
  if (exact) {
    return exact;
  }
  const matches = tags.filter((tag) => tagTerms(tag).some((term) => tagKey(term) === key));
  return matches.length === 1 ? matches[0] : undefined;
};

/** The tags each part of a `#` search asks for: the one it names, or every one it could become while it's typed. */
export const findRequestedTags = <T extends TagTerm>(
  tags: ReadonlyArray<T>,
  keys: ReadonlyArray<string>,
) =>
  keys.map((key) => {
    const named = resolveTag(tags, key);

    return named
      ? [named]
      : tags.filter((tag) => tagTerms(tag).some((term) => tagKey(term).includes(key)));
  });

// Only reviewed terms may be added automatically to a vocabulary visible across tools.
export const starterTags = [
  "Admin",
  "Finance",
  "Maintenance",
  "Insurance",
  "Security",
  "Lifts",
  "Cleaning",
  "Invoice",
  "Monthly submission",
  "Contract",
  "Policy",
  "Tender",
  "Quotation",
  "Comparison",
  "Report",
  "Work completed",
  "Flooring",
  "Bylaws",
  "Errors & omissions",
  "Public liability",
  "Fire safety",
  "Landscaping",
  "Plumbing",
  "Electrical",
  "Waterproofing",
  "CCTV",
  "Inspection",
  "Repairs",
  "R&R",
  "Meeting minutes",
  "Claim",
  "Audit",
  "Budget",
].map((name) => ({ name }));

/** The estate's tag for a name the AI suggests, which can be a starter tag's other name for one renamed here. */
export const resolveSuggestedTag = <T extends TagTerm>(tags: ReadonlyArray<T>, value: string) => {
  const starter = resolveTag(starterTags, value);

  return resolveTag(tags, value) ?? (starter && resolveTag(tags, starter.name));
};

export const formatTagQuery = (name: string) => "#" + name.replaceAll(/[\\#]/g, String.raw`\$&`);

export const requestedTags = (words: string) => readTagQuery(words).map(tagKey);

/** A search as people read it: a tag query as its tags' names, without the `#` that marks them. */
export const describeSearch = (words: string) =>
  readTagQuery(words)
    .map((name) => name.trim())
    .join(", ") || words;

const readTagQuery = (words: string) => {
  const query = words.trim();
  if (!query.startsWith("#")) {
    return [];
  }
  const terms = [];
  let term = "";
  for (let i = 1; i < query.length; i++) {
    const char = query[i];
    if (char === "#") {
      terms.push(term);
      term = "";
    } else if (char === "\\" && (query[i + 1] === "#" || query[i + 1] === "\\")) {
      i++;
      term += query[i];
    } else {
      term += char;
    }
  }
  return [...terms, term].filter((name) => name.trim() !== "");
};

export const selectTags = (vocabulary: ReadonlyArray<TagTerm>, keys: ReadonlyArray<string>) => {
  const requested = findRequestedTags(vocabulary, keys);
  return (assigned: ReadonlyArray<string>) =>
    requested.every((tags) => tags.some(({ name }) => assigned.includes(name)));
};

export const suggestTags = <T extends TagTerm & { id: string }>(
  vocabulary: ReadonlyArray<T>,
  fields: ReadonlyArray<string>,
  picked: ReadonlyArray<string>,
) => {
  return createTagMatcher(vocabulary)(fields, picked);
};

export const createTagMatcher = <T extends TagTerm & { id: string }>(
  vocabulary: ReadonlyArray<T>,
) => {
  const terms = [...new Set(vocabulary.flatMap(tagTerms).map(tagKey))]
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  const patterns = terms.map((term) => {
    const escaped = term.replaceAll(/[.*+?^${}()|[\]\\]/g, String.raw`\$&`);
    const pattern = new RegExp(String.raw`(?<![\p{L}\p{N}])${escaped}(?![\p{L}\p{N}])`, "gu");
    return { term, pattern };
  });
  const resolved = new Map<string, T | undefined>();
  return (fields: ReadonlyArray<string>, picked: ReadonlyArray<string> = []) => {
    const text = fields.map(tagKey).join("\n");
    const matches = new Map<string, T>();
    const occupied = new Set<number>();
    for (const { term, pattern } of patterns) {
      if (!text.includes(term)) {
        continue;
      }
      for (const match of text.matchAll(pattern)) {
        if (occupied.has(match.index) || occupied.has(match.index + term.length - 1)) {
          continue;
        }
        for (let i = match.index; i < match.index + term.length; i++) {
          occupied.add(i);
        }
        if (!resolved.has(term)) {
          resolved.set(term, resolveTag(vocabulary, term));
        }
        const tag = resolved.get(term);
        if (tag && !picked.includes(tag.id)) {
          matches.set(tag.id, tag);
        }
      }
    }
    return [...matches.values()].slice(0, 5);
  };
};

export type TagChoice = {
  id: string;
  name: string;
  source: string | null;
  decision: boolean | null;
};
