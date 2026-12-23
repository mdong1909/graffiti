import type { ReactNode } from "react";

import { Section } from "./Section.tsx";
import { SectionLinks } from "./sectionAnchor.ts";

import classes from "./Overlay.module.css";

/**
 * A group of fields, or of whatever a `Dialog` shows: a `Section`, with its heading and `action`,
 * on the overlay's inset like the header's title, a section gap from the next. `divider` draws a
 * line above it, between sections about different things.
 * Unlike a page's sections, it isn't linked to: a link can't open a modal.
 */
export function FormSection({
  title,
  action,
  divider = false,
  children,
}: {
  title?: ReactNode | undefined;
  action?: ReactNode | undefined;
  divider?: boolean | undefined;
  children: ReactNode;
}) {
  return (
    <SectionLinks value={false}>
      <Section
        title={title}
        action={action}
        className={classes.section}
        data-divider={divider ? "" : undefined}
      >
        {children}
      </Section>
    </SectionLinks>
  );
}
