import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react";
import { Link } from "@void/react";
import type { ReactNode } from "react";

import classes from "./HeaderPath.module.css";

/** A part of the path before the page's own title. */
export interface HeaderPathPart {
  name: string;
  /** Where it opens; a part without one is plain text, like whose page it is. */
  href?: string | undefined;
  /** Leads its name, up to 20px: a project's icon, a person's face. */
  mark?: ReactNode;
  /** Never gives way when the header is narrow, as whose page it is shouldn't. */
  keep?: boolean | undefined;
}

/**
 * Where the page is, as `AppHeader`'s `title`: each part's mark and name, the first in bold, linked
 * where it opens something, with a caret between, then the page's own title. When the header is
 * narrow, earlier parts give way first, each keeping its first letters, and the title is cut short
 * last. On a phone the parts give way to Back, to the last part that links. Set `wideTitle` on the
 * header, so the path gets the room the middle doesn't use.
 */
export function HeaderPath({
  label,
  parts,
  title,
  children,
  aside,
}: {
  /** What the path is, for screen readers: "Where this thread is". */
  label: string;
  parts: ReadonlyArray<HeaderPathPart>;
  /** The page's own title, in full, which shows on hover once it's cut short. */
  title: string;
  /** Draws the title when it's more than text, like a name with code in it. */
  children?: ReactNode;
  /** After the title from 576px wide, like a badge saying what kind of page it is. */
  aside?: ReactNode;
}) {
  const back = parts.findLast((part) => part.href !== undefined);
  return (
    <nav className={classes.path} aria-label={label}>
      {parts.map((part, index) => (
        <span
          // Parts can share a name, never a place in the path.
          key={index}
          className={classes.part}
          data-keep={part.keep ? "true" : undefined}
          data-mark={part.mark === undefined ? undefined : "true"}
        >
          {part.mark}
          {part.href === undefined ? (
            <span className={classes.name}>{part.name}</span>
          ) : (
            <Link href={part.href} className={classes.name}>
              {part.name}
            </Link>
          )}
          <CaretRightIcon size={12} className={classes.caret} aria-hidden />
        </span>
      ))}
      {back?.href !== undefined && (
        <Link href={back.href} className={classes.back}>
          <CaretLeftIcon size={14} aria-hidden />
          <span className={classes.backName}>{back.name}</span>
        </Link>
      )}
      <span className={classes.title} title={title} aria-current="page">
        {children ?? title}
      </span>
      {aside !== undefined && (
        <span className={classes.aside}>
          <span>{aside}</span>
        </span>
      )}
    </nav>
  );
}
