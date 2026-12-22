import type { Plugin } from "vite-plus";

const PHOSPHOR_WEIGHTS =
  /^(import [^\n]+\nconst \w+ = )(?:\/\* @__PURE__ \*\/ )?(new Map\(\[[\s\S]*\]\));(\nexport \{[\s\S]*)$/;

// Dev serves the whole icon library as one prebundled file, and each icon draws all six weights as it loads:
// about 9,000 elements, half a second of every page load. Icons only call `get` on their weights, so build an
// icon's weights when it is first drawn. A production build already drops the icons nobody imports.
export const lazyPhosphorIcons = (): Plugin => ({
  name: "lazy-phosphor-icons",
  transform: {
    filter: {
      id: /@phosphor-icons\/react\/dist\/defs\//,
    },
    handler: (code) => {
      const lazyCode = code.replace(
        PHOSPHOR_WEIGHTS,
        "$1{ get(weight) { return (this.weights ??= $2).get(weight); } };$3",
      );

      if (lazyCode === code) {
        throw new Error("@phosphor-icons/react changed how it defines icon weights");
      }

      return { code: lazyCode, map: null };
    },
  },
});
