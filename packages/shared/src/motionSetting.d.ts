/**
 * `selector`, matching only while `<html>` also matches `root` (an attribute test like
 * `[data-graffiti-motion="reduce"]`). The test goes on the selector's first compound, which is
 * either `<html>` itself or inside it, in a `:where()` so its specificity doesn't change.
 * @param {string} selector
 * @param {string} root
 */
export declare function whileRootMatches(selector: string, root: string): string;
export type CssNode = {
  type: string;
  name?: string;
  params?: string;
  selectors?: Array<string>;
  parent?: CssNode;
  nodes?: Array<CssNode>;
  clone: () => CssNode;
  after: (nodes: Array<CssNode>) => void;
  error: (message: string) => Error;
  walkRules: (visit: (rule: CssNode) => void) => void;
  walkAtRules: (name: string, visit: (rule: CssNode) => void) => void;
};
/**
 * A PostCSS plugin that makes every stylesheet's reduced-motion queries follow the person's motion
 * setting, so CSS keeps writing the standard query and Reduce and Full work everywhere, Mantine's
 * styles included. Each `@media (prefers-reduced-motion: reduce) { … }` keeps the device's answer
 * only while the setting is Auto (`:not([data-graffiti-motion="full"])`), and its rules are repeated
 * right after it for `[data-graffiti-motion="reduce"]`; `no-preference` mirrors it with Full. A
 * query that mixes the feature with anything else fails the build, since it can't be split.
 * @returns {{ postcssPlugin: string, OnceExit: (root: CssNode) => void }}
 */
export declare function motionSetting(): {
  postcssPlugin: string;
  OnceExit: (root: CssNode) => void;
};
export declare namespace motionSetting {
  var postcss: boolean;
}
