import { Group, Text } from "@mantine/core";

import { VendorNames } from "../vendors/VendorNames.tsx";
import { ProjectMenu } from "./ProjectMenu.tsx";

type AudienceProject = {
  id: string;
  name: string;
  vendors: ReadonlyArray<{ id: string; name: string }>;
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
      <Text component="div" size="xs" c="dimmed">
        {picked ? (
          <>
            <VendorNames vendors={picked.vendors} /> will see it
          </>
        ) : (
          "No other vendor will see it"
        )}
      </Text>
    </div>
  );
};
