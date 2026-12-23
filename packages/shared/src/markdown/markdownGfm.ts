/**
 * Markdown read with all of GFM (tables, strikethrough, task lists, footnotes) as well as
 * directives, for code that works with those as nodes: the editor and plain text. Kept apart
 * from `markdownTree.ts` so a page that only rewrites or serializes Markdown doesn't load GFM's
 * parser; write the tree back with `toMarkdownString` from there.
 */
import type { Root } from "mdast";
import { directiveFromMarkdown } from "mdast-util-directive";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { directive } from "micromark-extension-directive";
import { gfm } from "micromark-extension-gfm";

import { bareNamesAsText } from "./markdownTree.ts";

export function parseGfmMarkdown(markdown: string): Root {
  return bareNamesAsText(
    fromMarkdown(markdown, {
      extensions: [gfm(), directive()],
      mdastExtensions: [gfmFromMarkdown(), directiveFromMarkdown()],
    }),
  );
}
