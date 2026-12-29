import { ISSUE_STATUS_NAMES } from "@graffiti/shared/issues/issueStatus.ts";
import type { IssueStatus } from "@graffiti/shared/records/enums.ts";

import { ListRow } from "../ListRow.tsx";
import { RowList } from "../RowList.tsx";
import { StatusGlyph } from "./IssueStatusPicker.tsx";

type IssueMentionsProps = {
  issues: ReadonlyArray<{
    number: number;
    title: string;
    status: IssueStatus;
    /** Where it opens. */
    href: string;
  }>;
};

/** The issues whose words name this one, each with how it stands. */
export const IssueMentions = ({ issues }: IssueMentionsProps) => (
  <RowList bordered aria-label="Mentioned in">
    {issues.map(({ number, title, status, href }) => (
      <ListRow
        key={number}
        href={href}
        mark={<StatusGlyph status={status} size={18} />}
        title={title}
        summary={`#${number} · ${ISSUE_STATUS_NAMES[status]}`}
      />
    ))}
  </RowList>
);
