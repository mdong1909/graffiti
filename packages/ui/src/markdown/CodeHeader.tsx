import type { ReactNode } from "react";

import { FileIcon } from "./FileIcon.tsx";

import classes from "./pierre.module.css";

/** A code view's header: icon, name, anything `extra` adds beside it, then its buttons. */
export function CodeHeader({
  file,
  label,
  mono,
  extra,
  children,
}: {
  /** A file name whose type picks the icon; none for plain text. */
  file?: string | undefined;
  /** The name or language; a node for a path that links somewhere. */
  label?: ReactNode | undefined;
  /** File names and paths: monospace and selectable. Language names are in the UI font. */
  mono?: boolean | undefined;
  extra?: ReactNode | undefined;
  children: ReactNode;
}) {
  return (
    <div className={`${classes.header} ${classes.chrome}`}>
      {file && label && <FileIcon fileName={file} />}
      <span className={mono ? `${classes.label} ${classes.path}` : classes.label}>{label}</span>
      {extra}
      <span style={{ flex: 1 }} />
      {children}
    </div>
  );
}
