import { FileProjectLine } from "@graffiti/ui/files/FileProjectLine";

import { findProject } from "../../issues/parts/estate-projects";
import type { EstateFile } from "./estate-files";

/** The project a file is in, through its issue, or nothing for one in none. */
export const FileProject = ({ issue }: Pick<EstateFile, "issue">) => {
  const project = findProject(issue?.projectId);

  return (
    issue &&
    project && (
      <FileProjectLine
        project={{ name: project.name, href: "/tools/issues/project" }}
        issue={{ ...issue, href: "/tools/issues" }}
      />
    )
  );
};
