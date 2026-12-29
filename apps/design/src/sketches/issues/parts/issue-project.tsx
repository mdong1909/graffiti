import { IssueProjectDialog } from "@graffiti/ui/issues/IssueProjectDialog";
import { ProjectMenu } from "@graffiti/ui/issues/ProjectMenu";
import { Box } from "@mantine/core";
import { useState } from "react";

import { findProject, PROJECTS } from "./estate-projects";
import type { IssuePaneProps } from "./issue-parts";

type IssueProjectProps = Pick<IssuePaneProps, "issue" | "desk">;

/** An issue's project, to press and pick another. It says who starts and stops seeing the issue first. */
export const IssueProject = ({ issue, desk }: IssueProjectProps) => {
  const { number, projectId = null, sharedWith = [], files, entries } = issue;
  // Undefined while nothing is being moved, and null to take it out.
  const [target, setTarget] = useState<string | null>();
  const next = findProject(target);
  const seenNow = [...new Set([...(findProject(projectId)?.vendors ?? []), ...sharedWith])];
  const seenNext = [...new Set([...(next?.vendors ?? []), ...sharedWith])];

  return (
    <Box miw={0} maw="100%">
      <ProjectMenu
        label="Project"
        projects={PROJECTS}
        pickedId={projectId}
        noneLabel="No project"
        onPick={setTarget}
      />
      {target !== undefined && (
        <IssueProjectDialog
          projectName={next?.name ?? null}
          gaining={seenNext.filter((name) => !seenNow.includes(name))}
          losing={seenNow.filter((name) => !seenNext.includes(name))}
          fileNames={files}
          commentCount={
            entries.filter(({ kind, isDeleted }) => kind === "comment" && !isDeleted).length
          }
          onMove={async () => {
            desk.setProject(number, target);

            return await Promise.resolve(null);
          }}
          onClose={() => setTarget(undefined)}
        />
      )}
    </Box>
  );
};
