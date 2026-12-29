import { Group, Text } from "@mantine/core";

import { ProjectMenu } from "./ProjectMenu.tsx";

type AudienceProject = {
  id: string;
  name: string;
  vendors: ReadonlyArray<{ name: string }>;
};

type IssueAudienceProps = {
  /** The open ones the vendor is on. */
  projects: ReadonlyArray<AudienceProject>;
  /** Null for only the estate. */
  projectId: string | null;
  onChange: (projectId: string | null) => void;
};

/** Who will see the issue a vendor is about to open: a project, or only the estate. */
export const IssueAudience = ({ projects, projectId, onChange }: IssueAudienceProps) => {
  const picked = projects.find(({ id }) => id === projectId);

  return (
    <div>
      <Group gap={4}>
        <Text size="xs" c="dimmed">
          Open in
        </Text>
        <ProjectMenu
          label="Open in"
          projects={projects.map(({ id, name }) => ({ id, name, isClosed: false }))}
          pickedId={projectId}
          noneLabel="Only the estate"
          onPick={onChange}
        />
      </Group>
      <Text size="xs" c="dimmed">
        {picked
          ? `${LIST.format(picked.vendors.map(({ name }) => name))} will see it`
          : "No other vendor will see it"}
      </Text>
    </div>
  );
};

const LIST = new Intl.ListFormat("en-US");
