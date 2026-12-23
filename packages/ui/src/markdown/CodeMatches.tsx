import { linkAttributes } from "@graffiti/shared/links.ts";
import type { ReactNode } from "react";

import { CodeFrame } from "./CodeFrame.tsx";
import { CodeHeader } from "./CodeHeader.tsx";
import { CodeLines } from "./CodeLines.tsx";
import type { CodeLine } from "./CodeLines.tsx";

export interface CodeMatchesProps {
  /** The file's path: named in the header, and picks the icon and language. */
  path: string;
  /** The lines to show, in order; a jump in numbers draws a gap between runs. */
  lines: ReadonlyArray<CodeLine>;
  /** Opens the file; the path in the header links to it. */
  href?: string | undefined;
  /** Makes each line's number a link, to the line in the file. */
  lineHref?: ((line: number) => string) | undefined;
  /** Beside the path, like the repository it's in. */
  extra?: ReactNode | undefined;
  /** Buttons at the header's end. */
  actions?: ReactNode | undefined;
}

/**
 * The parts of one file a search matched, as a code search page lists them: the file's header,
 * then its matched lines with the lines around them, each run apart from the next.
 */
export function CodeMatches({ path, lines, href, lineHref, extra, actions }: CodeMatchesProps) {
  return (
    <CodeFrame>
      <CodeHeader
        file={path}
        mono
        label={
          href ? (
            <a href={href} style={{ color: "inherit" }} {...linkAttributes(href)}>
              {path}
            </a>
          ) : (
            path
          )
        }
        extra={extra}
      >
        {actions}
      </CodeHeader>
      <CodeLines lines={lines} path={path} lineHref={lineHref} framed />
    </CodeFrame>
  );
}
