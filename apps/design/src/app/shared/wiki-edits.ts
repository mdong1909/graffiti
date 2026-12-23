/** Whose recent wiki edits a profile's or team page's Wiki section lists. */
export type WikiEditsOwner = { kind: "person"; username: string } | { kind: "team"; slug: string };

/** The `WikiEdits` record's id in fate for `owner`: `person:jdoe` or `team:workers`. */
export function wikiEditsId(owner: WikiEditsOwner): string {
  return owner.kind === "person" ? `person:${owner.username}` : `team:${owner.slug}`;
}

/** The owner a `WikiEdits` id names, or null for an id that isn't one. */
export function parseWikiEditsId(id: string): WikiEditsOwner | null {
  const separator = id.indexOf(":");
  const kind = id.slice(0, separator);
  const name = id.slice(separator + 1).toLowerCase();
  if (separator < 0 || !name) {
    return null;
  }
  return kind === "person"
    ? { kind, username: name }
    : kind === "team"
      ? { kind, slug: name }
      : null;
}
