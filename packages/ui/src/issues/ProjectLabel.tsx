import { FolderIcon } from "@phosphor-icons/react";

import classes from "./ProjectLabel.module.css";

/** The project something is in, by a folder. A long name is cut to one line. */
export const ProjectLabel = ({ name }: { name: string }) => (
  <span className={classes.label}>
    <FolderIcon size={14} />
    <span className={classes.name}>{name}</span>
  </span>
);
