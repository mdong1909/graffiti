import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { findSketch } from "../../../src/sketches";
import { parseSketchView } from "../../../src/sketches/view";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler((c) => {
  const found = findSketch(c.req.param("tool") ?? "", c.req.param("sketch") ?? "");

  if (!found) {
    return c.notFound();
  }

  return {
    tool: found.tool,
    name: found.name,
    title: found.sketch.title,
    view: parseSketchView(c.req.query("view")),
  };
});

export const head = defineHead<Props>((_c, props) => ({ title: props.title }));
