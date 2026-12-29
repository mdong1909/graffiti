import { Anchor, Box, Group, Text } from "@mantine/core";
import { FolderIcon } from "@phosphor-icons/react";

import { AppLink } from "../AppLink.tsx";

type FileProjectLineProps = {
  project: { name: string; href: string };
  /** The one the file is on, which is what puts it in the project. */
  issue: { number: number; title: string; href: string };
};

/** The project a file is in, then the issue it's on, each to open. It goes over the file's tags. */
export const FileProjectLine = ({ project, issue }: FileProjectLineProps) => (
  <Group gap={6} wrap="nowrap" align="flex-start">
    <Box component="span" flex="none" pt={2} lh={1}>
      <FolderIcon size={16} />
    </Box>
    <Text component="div" size="sm" miw={0}>
      <Anchor component={AppLink} href={project.href} inherit>
        {project.name}
      </Anchor>
      <Text span inherit c="dimmed">
        {" › "}
      </Text>
      <Anchor component={AppLink} href={issue.href} inherit>
        {`#${issue.number} ${issue.title}`}
      </Anchor>
    </Text>
  </Group>
);
