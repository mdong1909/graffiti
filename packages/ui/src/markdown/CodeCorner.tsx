import type { ReactNode } from "react";

import { FileIcon } from "./FileIcon.tsx";

import classes from "./pierre.module.css";

/**
 * The language and Copy, quietly in the top-right corner of code that has nothing else to put in
 * a header, or on a row of their own above it once its first line (`firstLineWidth`) reaches them.
 */
export function CodeCorner({
  file,
  label,
  firstLine,
  children,
}: {
  file?: string | undefined;
  label?: string | undefined;
  /** How wide the first line is, as CSS. */
  firstLine: string;
  children: ReactNode;
}) {
  return (
    <div className={`${classes.corner} ${classes.chrome}`}>
      <span className={classes.firstLine} style={{ width: firstLine }} />
      <div className={classes.controls}>
        {file && label && <FileIcon fileName={file} />}
        {label && <span className={classes.label}>{label}</span>}
        {children}
      </div>
    </div>
  );
}
