import type { Theme } from "@pierre/highlights";

/**
 * Match base's theme: every token colored with a `--graffiti-syntax-*` variable, which each base
 * sets per scheme from its hue (`themeBaseCss` in `@graffiti/shared/theme/bases.ts`), so code follows the
 * base and mode with one theme. Types share the function color and constants the number color, as
 * the approved design drew them; variables, properties, and punctuation take the text color.
 */
const baseCodeTheme: Theme = {
  name: "Match base",
  appearance: "light",
  cssVariables: { prefix: "--graffiti-syntax-" },
  style: {
    "editor.foreground": "fg",
    syntax: {
      comment: "comment",
      "comment.doc": "comment",
      string: "string",
      "string.escape": "number",
      "string.regex": "string",
      "text.literal": "string",
      keyword: "keyword",
      operator: "keyword",
      preproc: "keyword",
      boolean: "number",
      number: "number",
      constant: "number",
      "property.json_key": "keyword",
      function: "fn",
      constructor: "fn",
      type: "fn",
      attribute: "fn",
      tag: "keyword",
      link_text: "fn",
      link_uri: "string",
    },
  },
};

export default baseCodeTheme;
