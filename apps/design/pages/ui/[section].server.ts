import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { sectionFor, sectionHref } from "../../src/reference/sections/list";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler((c) => {
  const id = c.req.param("section") ?? "";
  const section = sectionFor(id);

  if (!section) {
    return c.notFound();
  }

  // An old address of a section that was renamed, split or merged.
  if (section.id !== id) {
    return c.redirect(sectionHref(section.id), 301);
  }

  return { section: section.id, label: section.label };
});

export const head = defineHead<Props>((_c, props) => ({ title: props.label }));
