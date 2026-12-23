import type { CSSProperties } from "react";

import { RedactedText } from "../RedactedSecret.tsx";
import { FOLD_HEIGHT, GAP } from "./codeChrome.ts";
import type { PlainCodeRow } from "./codeChrome.ts";
import { gutterWidth } from "./pierre.ts";

import classes from "./pierre.module.css";

/**
 * Code as plain monospace text, laid out as Pierre lays it out (its padding, line height, and
 * gutter), until Pierre has highlighted it. The server's HTML has the code, and when the colors
 * arrive nothing changes size or moves. `lastLine` sets the gutter's width; without it there are
 * no line numbers. `height` clips it to a view that shows only part of the code.
 */
export function PlainCode({
  rows,
  lastLine,
  wrap = false,
  height,
}: {
  rows: ReadonlyArray<PlainCodeRow>;
  lastLine?: number | undefined;
  wrap?: boolean | undefined;
  height?: string | undefined;
}) {
  const style: CSSProperties & Record<`--${string}`, string> = {
    "--graffiti-plain-gap": `${GAP}px`,
    "--graffiti-plain-fold": `${FOLD_HEIGHT}px`,
  };
  if (lastLine !== undefined) {
    style["--graffiti-code-gutter"] = gutterWidth(lastLine);
  }
  if (height !== undefined) {
    style.height = height;
  }
  return (
    <pre
      className={classes.plainCode}
      style={style}
      data-numbers={lastLine === undefined ? undefined : ""}
      data-wrap={wrap ? "" : undefined}
    >
      {rows.map((row, index) =>
        row === "fold" ? (
          <span key={index} className={classes.plainFold} />
        ) : (
          <span key={index} className={classes.plainRow}>
            {lastLine !== undefined && <span className={classes.plainNumber}>{row.number}</span>}
            <span className={classes.plainText}>
              <RedactedText text={row.text || "\n"} />
            </span>
          </span>
        ),
      )}
    </pre>
  );
}
