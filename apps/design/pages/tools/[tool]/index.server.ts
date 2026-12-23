import type { InferProps } from "void";
import { defineHandler, defineHead } from "void";

import { findTool } from "../../../src/tools";

export type Props = InferProps<typeof loader>;

export const loader = defineHandler((c) => {
  const tool = findTool(c.req.param("tool") ?? "");

  if (!tool) {
    return c.notFound();
  }

  return {
    slug: tool.slug,
    name: tool.name,
  };
});

export const head = defineHead<Props>((_c, props) => ({ title: props.name }));
