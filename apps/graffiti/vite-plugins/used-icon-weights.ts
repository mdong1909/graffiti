import type { Plugin } from "vite-plus";

const UNUSED_WEIGHT = /\n {2}\[\n {4}"(?:light|thin)",\n[\s\S]*?\n {2}\],?(?=\n)/g;

const WEIGHT_LOOKUP = "m.get(o != null ? o : f)";

/**
 * Leaves the `thin` and `light` drawings, which the design never uses, out of the build: every Phosphor icon carries
 * all six of its weights. An icon that asks for one of the two anyway is drawn in `regular`.
 */
export const usedIconWeights = (): Plugin => ({
  name: "used-icon-weights",
  apply: "build",
  transform: {
    filter: {
      id: /@phosphor-icons\/react\/dist\/(?:defs\/|lib\/IconBase\.)/,
    },
    handler: (code, id) => {
      const isIcon = id.includes("/defs/");
      const usedCode = isIcon
        ? code.replaceAll(UNUSED_WEIGHT, "")
        : code.replace(WEIGHT_LOOKUP, `(${WEIGHT_LOOKUP} ?? m.get("regular"))`);

      if (usedCode === code || (isIcon && /"(?:light|thin)"/.test(usedCode))) {
        throw new Error("@phosphor-icons/react changed how it defines icon weights");
      }

      return { code: usedCode, map: null };
    },
  },
});
