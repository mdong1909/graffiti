import { FileIcon, GavelIcon, LinkBreakIcon, SignatureIcon } from "@phosphor-icons/react";
import type { Icon } from "@phosphor-icons/react";

import { Badge } from "../Badge.tsx";
import type { BadgeTone } from "../Badge.tsx";
import { ListRow } from "../ListRow.tsx";
import { Mark } from "../Mark.tsx";
import { RowList } from "../RowList.tsx";

export type IssueLinkKind = "tender" | "contract" | "file";

export type IssueLink = {
  id: string;
  kind: IssueLinkKind;
  name: string;
  /** What comes next, or when it ended: “Closes Jan 5”. */
  about: string;
  /** How it stands now, in two or three words. */
  state: string;
  tone: BadgeTone;
  /** Before the state's words: a check for one that's signed. */
  stateIcon?: Icon | undefined;
  /** Where it opens. */
  href?: string | undefined;
};

type IssueLinksProps = {
  links: ReadonlyArray<IssueLink>;
  /** Takes one off the issue, and nothing else. */
  onUnlink?: ((link: IssueLink) => void) | undefined;
};

/** The tenders and contracts an issue follows, each with how it stands now. */
export const IssueLinks = ({ links, onUnlink }: IssueLinksProps) => (
  <RowList bordered aria-label="Tenders and contracts">
    {links.map((link) => (
      <ListRow
        key={`${link.kind}-${link.id}`}
        href={link.href}
        mark={<IssueLinkMark kind={link.kind} />}
        title={link.name}
        summary={link.about}
        status={
          <Badge
            tone={link.tone}
            size="xs"
            icon={link.stateIcon && <link.stateIcon size={12} weight="bold" />}
          >
            {link.state}
          </Badge>
        }
        label={link.name}
        actions={
          onUnlink &&
          (() => [
            {
              label: "Take off this issue",
              icon: LinkBreakIcon,
              group: "other",
              onSelect: () => onUnlink(link),
            },
          ])
        }
      />
    ))}
  </RowList>
);

export const IssueLinkMark = ({ kind }: { kind: IssueLinkKind }) => {
  const { icon, color } = LINK_MARKS[kind];

  return <Mark icon={icon} color={color} />;
};

const LINK_MARKS = {
  tender: { icon: GavelIcon, color: "teal" },
  contract: { icon: SignatureIcon, color: "violet" },
  file: { icon: FileIcon, color: "gray" },
} as const;
