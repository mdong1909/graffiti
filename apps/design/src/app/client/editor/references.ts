import { formatGitHubItemId, parseGitHubItemUrl } from "../../shared/github.ts";
import { wikiLinkPreview } from "../../shared/links.ts";
import { NOT_PROJECTS } from "../../shared/reference-keys.ts";
import { recognizeText, recognizeUrl } from "../../shared/reference-kinds.ts";
import type { RecognizedReference } from "../../shared/reference-kinds.ts";
import type { SearchResult } from "../../shared/search.ts";

/**
 * What the editor's reference pickers insert for a row, before it's given an icon: an island with
 * its attributes, or a link for kinds with no island (a service, a Jira issue).
 */
export type ReferenceChoice = Omit<RecognizedReference, "subtitle"> & {
  subtitle?: SearchResult["subtitle"];
};

const PROFILE = /^\/~([\w.-]+)$/;
const TEAM_PAGE = /^\/\+([\w.-]+)$/;

/**
 * `~` at the start of a word, alone or before a letter, as the server reads a person's handle:
 * the people picker's trigger, which opens on the viewer's circle until a name is typed. Its
 * query is what follows the `~`. A digit (`~5 minutes`), a second `~` (strikethrough), or an `@`
 * before it (the `@` picker's query) closes it.
 */
export const PERSON_TRIGGER = /(?<![\w~\\@])~((?:[a-z][\w.-]*)?)$/i;

/**
 * `+` at the start of a word, alone or before a letter: the team picker's trigger. `+1`, `C++`,
 * and a `+` followed by a space close it.
 */
export const TEAM_TRIGGER = /(?<![\w+\\@])\+((?:[a-z][\w-]*)?)$/i;

/**
 * The start of a key at the start of a word: a Jira project key and `-` (`RM-`, `RM-12`), but
 * not a look-alike (`SHA-`, `UTF-`), or a repository and `#` (`owner/repo#`, `group/project#12`)
 * or `!` and a number (`group/project!12`, never a bare `!`). Its query is the whole key. Nothing
 * opens after `@`, where the `@` picker is already reading the key.
 */
export const KEY_TRIGGER = new RegExp(
  String.raw`(?<![\w./\\@-])(` +
    String.raw`(?!(?:${[...NOT_PROJECTS].join("|")})-)[A-Z][A-Z0-9_]{1,9}-\d{0,7}` +
    String.raw`|[A-Za-z0-9][\w.-]*(?:\/[\w.-]+)+(?:#\d{0,7}|!\d{1,7})` +
    ")$",
);

/**
 * What a whole key names (`REFERENCE_KINDS`): a Jira issue, a GitHub pull request or issue, or a
 * GitLab merge request or issue. `owner/repo#12` could be either GitHub or GitLab, so it's offered
 * as both, GitHub first since its island can say whether it's there.
 */
export function keyReferences(key: string): Array<ReferenceChoice> {
  return recognizeText(key);
}

/**
 * What a query names on its own, listed before any search result: a link Graffiti knows, read as
 * pasting it reads it, or a key, `owner/name`, `~username` or `+team`, read as typing it reads
 * it. Both come from `REFERENCE_KINDS`, so each inserts what pasting or typing the same text does.
 */
export function recognizedReferences(query: string, origin: string): Array<ReferenceChoice> {
  const text = query.trim();
  if (/^https?:\/\//.test(text)) {
    const found = recognizeUrl(text, origin);
    // A link stays as it was pasted, as pasting it keeps it (`pasteLink`).
    return found ? [{ ...found, key: `link:${text}`, href: found.island ? found.href : text }] : [];
  }
  return recognizeText(text);
}

/**
 * A search result as a row of the `@` picker: a person, team or wiki page becomes its island, and
 * anything else with a page (a service) a link to it. Null for results that aren't references,
 * like a person without a profile.
 */
export function resultReference(
  source: { id: string; noun: () => string },
  result: SearchResult,
): ReferenceChoice | null {
  const href = decodeURIComponent(result.href);
  const subtitle = (detail: SearchResult["subtitle"]) => [source.noun(), ...[detail ?? []].flat()];
  if (source.id === "people") {
    const username = PROFILE.exec(href)?.[1];
    return username && result.entity?.type === "user"
      ? {
          key: `person:${username}`,
          label: result.title,
          subtitle: result.subtitle,
          kind: "person",
          href,
          island: "person",
          attrs: { username },
        }
      : null;
  }
  if (source.id === "teams") {
    const slug =
      (result.entity?.type === "team" ? result.entity.slug : undefined) ??
      TEAM_PAGE.exec(href)?.[1];
    return slug
      ? {
          key: `team:${slug}`,
          label: result.title,
          // A team's subtitle already says what it is ("Team", "Department").
          subtitle: result.subtitle ?? source.noun(),
          kind: "team",
          href: `/+${slug}`,
          island: "team",
          attrs: { slug },
        }
      : null;
  }
  const wiki = wikiLinkPreview(result.href);
  if (wiki) {
    return {
      key: `wiki:${wiki.id}`,
      label: result.title,
      subtitle: subtitle(result.subtitle),
      kind: source.id,
      href: wiki.href,
      island: "wiki",
      attrs: { ref: wiki.id, href: wiki.href },
    };
  }
  const github = parseGitHubItemUrl(result.href);
  if (github) {
    const ref = formatGitHubItemId(github);
    return {
      key: `github:${ref}`,
      label: ref,
      subtitle: subtitle(result.title),
      kind: "github",
      href: result.href,
      island: "github",
      attrs: { ref },
    };
  }
  return {
    key: `${source.id}:${result.id}`,
    label: result.title,
    subtitle: subtitle(result.subtitle),
    kind: source.id,
    href: result.href,
    attrs: {},
  };
}

/** Rows in order with each reference once: what the query names first, then search results. */
export function withoutRepeats<Row extends { key: string }>(rows: ReadonlyArray<Row>): Array<Row> {
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (seen.has(row.key)) {
      return false;
    }
    seen.add(row.key);
    return true;
  });
}
