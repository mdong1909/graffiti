// @ts-check
// Plain JS with JSDoc types, like `vite.js`, which loads it: Node won't strip types from files
// under node_modules. Import nothing from this package's .ts files here.

/**
 * Each `prefers-reduced-motion` query the motion setting (`Appearance.access.motion`, which
 * `appearanceHtmlAttrs` puts on `<html>` as `data-graffiti-motion`) answers for. Under the query,
 * `device` is what `<html>` must also match for the device's answer to count: Reduce or Full
 * overrides it. `forced` is the setting that turns the rules on whatever the device says.
 */
const MOTION_QUERIES = new Map([
  [
    "(prefers-reduced-motion: reduce)",
    { device: ':not([data-graffiti-motion="full"])', forced: '[data-graffiti-motion="reduce"]' },
  ],
  [
    "(prefers-reduced-motion: no-preference)",
    { device: ':not([data-graffiti-motion="reduce"])', forced: '[data-graffiti-motion="full"]' },
  ],
]);

/** Pseudo-elements written with one colon, which end a compound like `::before` does. */
const LEGACY_PSEUDO_ELEMENT = /^:(?:before|after|first-line|first-letter)(?![\w-])/i;

/**
 * Where a selector's first compound ends: at its first combinator or pseudo-element, outside
 * brackets, parentheses, and strings.
 * @param {string} selector
 */
function firstCompoundEnd(selector) {
  let depth = 0;
  /** @type {string | null} */
  let quote = null;
  for (let at = 0; at < selector.length; at++) {
    const char = selector[at] ?? "";
    if (char === "\\") {
      at++;
    } else if (quote) {
      quote = char === quote ? null : quote;
    } else if (char === '"' || char === "'") {
      quote = char;
    } else if (char === "(" || char === "[") {
      depth++;
    } else if (char === ")" || char === "]") {
      depth--;
    } else if (
      depth === 0 &&
      (/[\s>+~]/.test(char) ||
        selector.startsWith("::", at) ||
        LEGACY_PSEUDO_ELEMENT.test(selector.slice(at)))
    ) {
      return at;
    }
  }
  return selector.length;
}

/**
 * `selector`, matching only while `<html>` also matches `root` (an attribute test like
 * `[data-graffiti-motion="reduce"]`). The test goes on the selector's first compound, which is
 * either `<html>` itself or inside it, in a `:where()` so its specificity doesn't change.
 * @param {string} selector
 * @param {string} root
 */
export function whileRootMatches(selector, root) {
  const at = firstCompoundEnd(selector);
  return `${selector.slice(0, at)}:where(:root${root}, :root${root} *)${selector.slice(at)}`;
}

/**
 * @typedef {object} CssNode The parts of a PostCSS node this plugin reads and changes.
 * @property {string} type
 * @property {string} [name]
 * @property {string} [params]
 * @property {string[]} [selectors]
 * @property {CssNode} [parent]
 * @property {CssNode[]} [nodes]
 * @property {() => CssNode} clone
 * @property {(nodes: CssNode[]) => void} after
 * @property {(message: string) => Error} error
 * @property {(visit: (rule: CssNode) => void) => void} walkRules
 * @property {(name: string, visit: (rule: CssNode) => void) => void} walkAtRules
 */

/**
 * Points each rule in `media` at `root`, leaving keyframes alone.
 * @param {CssNode} media
 * @param {string} root
 */
function pointRules(media, root) {
  media.walkRules((rule) => {
    if (rule.parent?.type === "atrule" && /keyframes$/i.test(rule.parent.name ?? "")) {
      return;
    }
    rule.selectors = (rule.selectors ?? []).map((selector) => whileRootMatches(selector, root));
  });
}

/**
 * A PostCSS plugin that makes every stylesheet's reduced-motion queries follow the person's motion
 * setting, so CSS keeps writing the standard query and Reduce and Full work everywhere, Mantine's
 * styles included. Each `@media (prefers-reduced-motion: reduce) { … }` keeps the device's answer
 * only while the setting is Auto (`:not([data-graffiti-motion="full"])`), and its rules are repeated
 * right after it for `[data-graffiti-motion="reduce"]`; `no-preference` mirrors it with Full. A
 * query that mixes the feature with anything else fails the build, since it can't be split.
 * @returns {{ postcssPlugin: string, OnceExit: (root: CssNode) => void }}
 */
export function motionSetting() {
  return {
    postcssPlugin: "graffiti:motion-setting",
    OnceExit(root) {
      root.walkAtRules("media", (media) => {
        const params = media.params?.trim() ?? "";
        const query = MOTION_QUERIES.get(params);
        if (!query) {
          if (params.includes("prefers-reduced-motion")) {
            throw media.error(
              "Write a reduced-motion query on its own, as (prefers-reduced-motion: reduce) or (prefers-reduced-motion: no-preference), so it can follow the motion setting.",
            );
          }
          return;
        }
        const forced = media.clone();
        pointRules(media, query.device);
        pointRules(forced, query.forced);
        media.after(forced.nodes ?? []);
      });
    },
  };
}
motionSetting.postcss = true;
