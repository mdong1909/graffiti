import { IssueLinkChoices, IssueLinkDialog } from "@graffiti/ui/issues/IssueLinkDialog";
import type { IssueLink } from "@graffiti/ui/issues/IssueLinks";
import { ActionIcon, Tooltip } from "@mantine/core";
import { LinkSimpleIcon } from "@phosphor-icons/react";
import { useState } from "react";

import { ISSUES } from "./estate-issues";
import type { IssuePaneProps } from "./issue-parts";

/** Finds a tender or a contract the estate has and puts it on the issue. */
export const LinkButton = ({ issue, desk }: Pick<IssuePaneProps, "issue" | "desk">) => {
  const [isOpen, setIsOpen] = useState(false);

  const pick = (id: string) => {
    const link = CHOICES.find((each) => each.id === id);

    if (link) {
      desk.link(issue.number, link);
    }

    setIsOpen(false);
  };

  return (
    <>
      <Tooltip label="Link a tender or file">
        <ActionIcon
          variant="subtle"
          color="gray"
          aria-label="Link a tender or file"
          onClick={() => setIsOpen(true)}
        >
          <LinkSimpleIcon size={18} />
        </ActionIcon>
      </Tooltip>
      {isOpen && (
        <IssueLinkDialog onClose={() => setIsOpen(false)}>
          <IssueLinkChoices
            choices={CHOICES.filter(({ id }) => !issue.links.some((link) => link.id === id))}
            onPick={({ id }) => pick(id)}
          />
        </IssueLinkDialog>
      )}
    </>
  );
};

const CHOICES: ReadonlyArray<IssueLink> = [
  ...ISSUES.flatMap(({ links }) => links),
  {
    id: "Pool pump servicing",
    kind: "tender",
    name: "Pool pump servicing",
    about: "Closes Jan 8",
    state: "1 bid",
    tone: "info",
  },
];
