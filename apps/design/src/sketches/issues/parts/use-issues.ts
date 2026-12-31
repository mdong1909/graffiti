import { ISSUE_STATUS_NAMES } from "@graffiti/shared/issues/issueStatus.ts";
import type { IssueStatus } from "@graffiti/shared/records/enums.ts";
import type { IssueLink } from "@graffiti/ui/issues/IssueLinks";
import { useState } from "react";

import { formatShortDay, joinNames } from "../../../estate/days";
import { VIEWER } from "../../../estate/settings/people";
import { TODAY } from "../../files/parts/filed-contracts";
import { DEFAULT_OWNER, ISSUES } from "./estate-issues";
import type { Issue, IssueEntry } from "./estate-issues";

export type IssueDraft = Pick<
  Issue,
  "title" | "description" | "owner" | "dueOn" | "categories" | "files" | "equipmentIds"
>;

export type Issues = ReturnType<typeof useIssues>;

/** The estate's issues and what can be done to them. Nothing is kept once the page is left. */
export const useIssues = (startsWith: ReadonlyArray<Issue> = ISSUES) => {
  const [issues, setIssues] = useState(startsWith);

  const change = (number: number, getChanges: (issue: Issue) => Partial<Issue>) =>
    setIssues((every) =>
      every.map((issue) => (issue.number === number ? { ...issue, ...getChanges(issue) } : issue)),
    );

  const changeEntry = (number: number, id: string, changes: Partial<IssueEntry>) =>
    change(number, ({ entries }) => ({
      entries: entries.map((entry) => (entry.id === id ? { ...entry, ...changes } : entry)),
    }));

  return {
    issues,

    edit: (number: number, changes: Partial<Pick<Issue, "title" | "description">>) =>
      change(number, () => changes),
    setStatus: (number: number, status: IssueStatus) =>
      change(number, (issue) =>
        issue.status === status
          ? {}
          : {
              status,
              entries: [...issue.entries, did(`moved it to ${ISSUE_STATUS_NAMES[status]}`, true)],
            },
      ),

    setOwner: (number: number, owner: string) =>
      change(number, ({ entries }) => ({
        owner,
        entries: [...entries, did(describeOwner(owner), false)],
      })),

    setCategories: (number: number, categories: ReadonlyArray<string>) =>
      change(number, () => ({ categories })),

    setProject: (number: number, projectId: string | null) => change(number, () => ({ projectId })),

    setDueOn: (number: number, dueOn: string) => change(number, () => ({ dueOn })),

    toggleFollowing: (number: number) =>
      change(number, ({ followers }) => ({
        followers: followers.includes(VIEWER)
          ? followers.filter((name) => name !== VIEWER)
          : [...followers, VIEWER],
      })),

    link: (number: number, link: IssueLink) =>
      change(number, ({ links, entries }) => ({
        links: [...links, link],
        entries: [...entries, did(`added ${link.name} to it`, true)],
      })),

    addFile: (number: number, name: string) =>
      change(number, ({ files, entries }) => ({
        files: [...files, name],
        entries: [...entries, did(`added ${name} to it`, true)],
      })),

    removeFile: (number: number, name: string) =>
      change(number, ({ files, entries }) => ({
        files: files.filter((each) => each !== name),
        entries: entries.map((entry) => ({
          ...entry,
          files: (entry.files ?? []).filter((each) => each !== name),
        })),
      })),
    unlink: (number: number, id: string) =>
      change(number, ({ links }) => ({ links: links.filter((link) => link.id !== id) })),

    comment: (number: number, text: string, files: ReadonlyArray<string>) =>
      change(number, (issue) => ({
        files: [...issue.files, ...files],
        entries: [
          ...issue.entries,
          {
            id: crypto.randomUUID(),
            kind: "comment",
            by: VIEWER,
            on: TODAY,
            text,
            isUpdate: true,
            files,
          },
        ],
      })),

    editComment: (number: number, id: string, text: string) =>
      changeEntry(number, id, { text, isEdited: true }),

    deleteComment: (number: number, id: string) =>
      changeEntry(number, id, { text: "", files: [], isDeleted: true }),

    /** The issue is done once every item is. */
    recordVisit: (
      number: number,
      itemIds: ReadonlyArray<string>,
      doneOn: string,
      files: ReadonlyArray<string>,
    ) =>
      change(number, (issue) => {
        if (!issue.visit) {
          return {};
        }

        const items = issue.visit.items.map((item) =>
          itemIds.includes(item.id) ? { ...item, doneOn } : item,
        );
        const names = items.filter(({ id }) => itemIds.includes(id)).map(({ name }) => name);
        const text = `recorded ${joinNames(names)} as done on ${formatShortDay(doneOn, TODAY)}`;

        return {
          visit: { ...issue.visit, items },
          status: items.every((item) => item.doneOn !== "") ? "DONE" : "DOING",
          files: [...issue.files, ...files],
          entries: [...issue.entries, { ...did(text, true), files }],
        };
      }),

    /** Answers with its number. */
    create: (draft: IssueDraft, projectId: string | null = null) => {
      const number = Math.max(...issues.map((issue) => issue.number)) + 1;

      setIssues((every) => [
        {
          ...draft,
          projectId,
          number,
          status: "TODO",
          followers: draft.owner === VIEWER ? [] : [VIEWER],
          links: [],
          visit: null,
          entries: [{ ...did("opened it", false), files: draft.files }],
        },
        ...every,
      ]);

      return number;
    },
  };
};

export const EMPTY_DRAFT: IssueDraft = {
  title: "",
  description: "",
  owner: DEFAULT_OWNER,
  dueOn: "",
  categories: [],
  files: [],
  equipmentIds: [],
};

const did = (what: string, isUpdate: boolean): IssueEntry => ({
  id: crypto.randomUUID(),
  kind: "event",
  by: VIEWER,
  on: TODAY,
  text: `${VIEWER} ${what}`,
  isUpdate,
});

const describeOwner = (owner: string) => (owner === VIEWER ? "took it" : `gave it to ${owner}`);
