import { REPAIRS_ID, UPDATES_NUMBER } from "./estate-projects";
import { IssueInbox } from "./issue-inbox";

type ProjectSketchProps = {
  /** What is on the page at first. */
  startsOn: "all" | "project" | "issue";
};

/** The issues page, opened on the project with several vendors. */
export const ProjectSketch = ({ startsOn }: ProjectSketchProps) => (
  <IssueInbox
    startsIn={startsOn === "all" ? undefined : REPAIRS_ID}
    startsAt={startsOn === "issue" ? UPDATES_NUMBER : null}
  />
);
