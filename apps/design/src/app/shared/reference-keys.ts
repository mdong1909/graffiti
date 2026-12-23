import { ORIGINS } from "./origins.ts";

/**
 * The keys people type for things in other services, shared by the server, which links them in
 * prose (`linkReferences`), and the editor, which offers them as they're typed.
 */

/**
 * Things shaped like issue keys that aren't: encodings, hashes, ciphers, standards, memory
 * and buses. Jira's own projects aren't known here, so these are told apart by name.
 */
export const NOT_PROJECTS: ReadonlySet<string> = new Set([
  "AES",
  "ARM",
  "CHACHA",
  "COVID",
  "CP",
  "CVE",
  "CWE",
  "DDR",
  "ECDSA",
  "EC",
  "GEN",
  "GPT",
  "GZIP",
  "HTTP",
  "IEEE",
  "IPV",
  "ISO",
  "LPDDR",
  "MD",
  "PCIE",
  "POLY",
  "RFC",
  "RSA",
  "SHA",
  "SSL",
  "TLS",
  "UTF",
  "WIN",
  "X",
]);

/** Whether a key's project part (`RM` in `RM-12`) can be a Jira project. */
export function isProjectKey(project: string): boolean {
  return !NOT_PROJECTS.has(project);
}

export function jiraIssueUrl(key: string): string {
  return `${ORIGINS.jira}/browse/${key}`;
}

/** A GitLab merge request (`group/project!12`) or issue (`group/project#12`) in GitLab. */
export function gitlabReferenceUrl(path: string, sign: string, number: string): string {
  return `${ORIGINS.gitlab}/${path}/-/${sign === "!" ? "merge_requests" : "issues"}/${number}`;
}
