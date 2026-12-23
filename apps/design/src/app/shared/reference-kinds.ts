import {
  defineReferenceKind,
  referenceReader,
  resolveReferences,
} from "@graffiti/shared/markdown/references.ts";
import type {
  Reference,
  ReferenceKind as PackageReferenceKind,
  ReferenceLink,
  ResolvedReference,
} from "@graffiti/shared/markdown/references.ts";

import { codeFileLabel, parseCodeFileLink } from "./code-links.ts";
import { formatGitHubItemId, parseGitHubItemId, parseGitHubItemUrl } from "./github.ts";
import { graffitiLink, wikiLinkPreview } from "./links.ts";
import { ORIGINS } from "./origins.ts";
import { gitlabReferenceUrl, isProjectKey, jiraIssueUrl } from "./reference-keys.ts";
import { SERVICES } from "./services/index.generated.ts";
import type { ServiceId } from "./services/index.generated.ts";

/**
 * Every kind of reference Graffiti reads, each with its typed form (`RM-12`, `~ana`,
 * `group/project!12`) and the links it reads (`jira.example.com/browse/RM-12`). The editor
 * (typing, pasting, and the `@` picker), the server's Markdown linker (`linkReferences`), and
 * search's Go to row all read with this one list (`@graffiti/shared/markdown/references.ts`), so a kind
 * reads the same everywhere it's written and a new kind is one entry here. See
 * `docs/inline-references.md`.
 */

/**
 * A reference Graffiti read: an island with its attributes for kinds that have one, or else a
 * link to `href` (a Jira issue, a GitLab merge request). `href` is where the thing is; the editor
 * keeps a pasted link as it was (a comment, a board), labeled the same.
 */
export type RecognizedReference = Reference & {
  island?: string;
  attrs: Readonly<Record<string, string>>;
};

/** How the Help tool's article and `cfi graffiti references` describe a kind. */
export type ReferenceGuide = {
  /** What it is, in a sentence's words: "Jira issue". */
  label: string;
  /** Several of it, for a sentence's list: "Jira issues". */
  plural: string;
  /** What to type for it, if it has a typed form. */
  typed?: string;
  /** A link to paste for it, without `https://`; a path starting with `/` is on Graffiti. */
  pasted?: string;
  /** Whether it shows with its title and state, or only as a link labeled as it's typed. */
  island: boolean;
  /** Whether the `@` picker can search for it, or only finds what's typed or pasted. */
  search: boolean;
};

export type ReferenceKind = PackageReferenceKind<RecognizedReference> & { guide: ReferenceGuide };

function defineReference(kind: ReferenceKind): ReferenceKind {
  defineReferenceKind(kind);
  return kind;
}

const PROFILE_PATH = /^\/~([\w.-]+)\/?$/;
const TEAM_PATH = /^\/\+([\w.-]+)\/?$/;
const JIRA_KEY = /^([A-Z][A-Z0-9_]{1,9})-[1-9]\d{0,6}$/;
const JIRA_BROWSE = /^\/browse\/([A-Z][A-Z0-9_]+-\d+)\/?$/;
const GITLAB_PATH =
  /^\/([A-Za-z0-9][\w.-]*(?:\/[\w.-]+)+)\/-\/(merge_requests|issues)\/(\d+)(?:\/|$)/;

/** Starts a key, a path, or a handle only at the start of a word, never inside a path or URL. */
const WORD_START = String.raw`(?<![\w./-])`;

function person(username: string, label: string): RecognizedReference {
  return {
    key: `person:${username}`,
    label,
    subtitle: "Person",
    kind: "person",
    href: `/~${username}`,
    island: "person",
    attrs: { username },
  };
}

function team(slug: string, label: string): RecognizedReference {
  const lower = slug.toLowerCase();
  return {
    key: `team:${lower}`,
    label,
    subtitle: "Team",
    kind: "team",
    href: `/+${lower}`,
    island: "team",
    attrs: { slug: lower },
  };
}

function jiraIssue(issueKey: string, href: string): RecognizedReference {
  return {
    key: `jira:${issueKey}`,
    label: issueKey,
    subtitle: "Jira issue",
    kind: "jira",
    href,
    attrs: {},
  };
}

function gitlabItem(path: string, sign: string, number: string, href: string): RecognizedReference {
  const label = `${path}${sign}${number}`;
  return {
    key: `gitlab:${label}`,
    label,
    subtitle: sign === "!" ? "GitLab merge request" : "GitLab issue",
    kind: "gitlab",
    href,
    attrs: {},
  };
}

function githubItem(item: Parameters<typeof formatGitHubItemId>[0]): RecognizedReference {
  const ref = formatGitHubItemId(item);
  const repo = `${ORIGINS.github}/${item.owner}/${item.name}`;
  return {
    key: `github:${ref}`,
    label: ref,
    subtitle: item.number === null ? "GitHub repository" : "GitHub pull request or issue",
    kind: "github",
    // GitHub sends an issue's link on to the pull request when that's what it is.
    href: item.number === null ? repo : `${repo}/issues/${item.number}`,
    island: "github",
    attrs: { ref },
  };
}

/** `selectedIssue=RM-12` on a board or search, or `/browse/RM-12`, on Jira. */
function jiraKeyFromUrl({ url }: ReferenceLink): string | null {
  if (url.origin !== ORIGINS.jira) {
    return null;
  }
  const browsed = JIRA_BROWSE.exec(url.pathname)?.[1];
  if (browsed) {
    return browsed;
  }
  const selected = url.searchParams.get("selectedIssue");
  return selected && JIRA_KEY.test(selected) ? selected : null;
}

/**
 * The kinds, in the order the picker lists what a query names. GitHub comes before GitLab, since
 * `owner/repo#12` could be either and GitHub's island can say whether it's there. Each typed
 * pattern is the one form the editor, the linker, and search accept.
 */
export const REFERENCE_KINDS: ReadonlyArray<ReferenceKind> = [
  defineReference({
    name: "person",
    guide: {
      label: "Person",
      plural: "people",
      typed: "~namey",
      pasted: "/~namey",
      island: true,
      search: true,
    },
    // Lowercase, as usernames are, so `~Ana` in prose never notifies anyone. Not after a
    // backslash or a second `~` (strikethrough), and never `~5` ("about five").
    typed: {
      before: String.raw`(?<![\w\\~])`,
      pattern: String.raw`~(?<username>[a-z][\w.-]*[a-z0-9])`,
      after: String.raw`\b`,
      read: ({ username }, text) => (username ? person(username, text) : null),
    },
    link: ({ url, own }) => {
      const username = own ? PROFILE_PATH.exec(url.pathname)?.[1] : undefined;
      return username ? person(username, `~${username}`) : null;
    },
  }),
  defineReference({
    name: "team",
    guide: {
      label: "Team",
      plural: "teams",
      typed: "+example-team",
      pasted: "/+example-team",
      island: true,
      search: true,
    },
    // Not `+1`, `C++`, or a `+` after a backslash.
    typed: {
      before: String.raw`(?<![\w\\+])`,
      pattern: String.raw`\+(?<slug>[A-Za-z][\w-]*[A-Za-z0-9])`,
      after: String.raw`\b`,
      read: ({ slug }, text) => (slug ? team(slug, text) : null),
    },
    link: ({ url, own }) => {
      const slug = own ? TEAM_PATH.exec(url.pathname)?.[1] : undefined;
      return slug ? team(slug, `+${slug.toLowerCase()}`) : null;
    },
  }),
  defineReference({
    name: "jira",
    guide: {
      label: "Jira issue",
      plural: "Jira issues",
      typed: "EXAMPLE-1234",
      pasted: `${new URL(ORIGINS.jira).host}/browse/EXAMPLE-1234`,
      island: false,
      search: false,
    },
    // A look-alike (`SHA-256`, `UTF-8`) isn't one, nor is a version (`RM-1.2`).
    typed: {
      before: WORD_START,
      pattern: String.raw`(?<project>[A-Z][A-Z0-9_]{1,9})-[1-9]\d{0,6}`,
      after: String.raw`(?![\w-]|\.\d)`,
      read: ({ project }, text) =>
        project && isProjectKey(project) ? jiraIssue(text, jiraIssueUrl(text)) : null,
    },
    // A board's or a search's selected issue goes to the issue, like its browse link.
    link: (link) => {
      const issueKey = jiraKeyFromUrl(link);
      return issueKey ? jiraIssue(issueKey, jiraIssueUrl(issueKey)) : null;
    },
  }),
  defineReference({
    name: "github",
    guide: {
      label: "GitHub pull request, issue, or repository",
      plural: "GitHub pull requests and issues",
      typed: "cloudflare/workerd#6123",
      pasted: `${new URL(ORIGINS.github).host}/cloudflare/workerd/pull/6123`,
      island: true,
      search: false,
    },
    // Only whole: in a sentence, `owner/repo#12` reads as GitLab, and `a/b` as a path.
    typed: {
      pattern: String.raw`[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+(?:#[1-9]\d{0,8})?`,
      prose: false,
      read: (_groups, text) => {
        const item = parseGitHubItemId(text);
        return item ? githubItem(item) : null;
      },
    },
    // Already where it goes: GitHub has no page in Graffiti.
    link: ({ url, own }) => {
      const item = own ? null : parseGitHubItemUrl(url.href);
      return item ? { ...githubItem(item), href: url.href } : null;
    },
  }),
  defineReference({
    name: "gitlab",
    guide: {
      label: "GitLab merge request or issue",
      plural: "GitLab merge requests and issues",
      typed: "example/edge/certs!482",
      pasted: `${new URL(ORIGINS.gitlab).host}/example/edge/certs/-/merge_requests/482`,
      island: false,
      search: false,
    },
    typed: {
      before: WORD_START,
      pattern: String.raw`(?<path>[a-z][\w.-]*(?:\/[\w.-]+)+)(?<sign>[!#])(?<number>\d{1,7})`,
      after: String.raw`\b`,
      read: ({ path, sign, number }) =>
        path && sign && number
          ? gitlabItem(path, sign, number, gitlabReferenceUrl(path, sign, number))
          : null,
    },
    // Any of its tabs, labeled as it would be typed.
    link: ({ url }) => {
      if (url.origin !== ORIGINS.gitlab) {
        return null;
      }
      const [, path, kind, number] = GITLAB_PATH.exec(url.pathname) ?? [];
      const sign = kind === "merge_requests" ? "!" : "#";
      return path && kind && number
        ? gitlabItem(path, sign, number, gitlabReferenceUrl(path, sign, number))
        : null;
    },
  }),
  defineReference({
    name: "code",
    guide: {
      label: "File in a repository",
      plural: "files in repositories",
      pasted: `${new URL(ORIGINS.sourcebot).host}/browse/${new URL(ORIGINS.gitlab).host}/example/edge/certs@HEAD/-/blob/src/index.ts`,
      island: false,
      search: false,
    },
    // Sourcebot and GitLab file links, labeled by repository, path, and line; the link stays.
    link: ({ url }) => {
      const file = parseCodeFileLink(url);
      if (!file) {
        return null;
      }
      return {
        key: `code:${file.repo}/${file.path}${file.line ? `#L${file.line}` : ""}`,
        label: codeFileLabel(file),
        subtitle: `File in ${file.repo}`,
        kind: "code",
        href: url.href,
        attrs: {},
      };
    },
  }),
  defineReference({
    name: "wiki",
    guide: {
      label: "Wiki page",
      plural: "wiki pages",
      pasted: `${new URL(ORIGINS.confluence).host}/spaces/EX/pages/123/Example+page`,
      island: true,
      search: true,
    },
    link: ({ target }) => {
      const page = wikiLinkPreview(target);
      return page
        ? {
            key: `wiki:${page.id}`,
            label: page.label,
            subtitle: "Wiki page",
            kind: "wiki",
            href: page.href,
            island: "wiki",
            attrs: { ref: page.id, href: page.href },
          }
        : null;
    },
  }),
];

/** Reads with `REFERENCE_KINDS`: whole typed references, links, and references in prose. */
export const referenceReading = referenceReader(REFERENCE_KINDS);

/** Every kind's reading of a whole typed reference, in the kinds' order. */
export function recognizeText(text: string): Array<RecognizedReference> {
  return referenceReading.readTyped(text);
}

/** The first kind's reading of a link, or null when no kind knows it. */
export function recognizeUrl(text: string, origin: string): RecognizedReference | null {
  return referenceReading.readLink(text, origin);
}

/**
 * What a whole search query names, each with Graffiti's page for it when there is one: a typed
 * reference, a link a kind reads, or any link `graffitiLink` maps or to Graffiti itself. A bare
 * `owner/name` is left out: search reads it as words or a path before a GitHub repository.
 */
export function goToReferences(
  query: string,
  origin: string,
): Array<ResolvedReference<RecognizedReference, ServiceId>> {
  return resolveReferences(query, {
    reader: referenceReading,
    localLink: graffitiLink,
    origin,
    appName: "Graffiti",
    serviceName: (service) => SERVICES[service].name,
  }).filter((found) => found.subtitle !== "GitHub repository");
}
