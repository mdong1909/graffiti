import type { CodeHighlightId } from "@graffiti/shared/theme/appearance.ts";

/** A highlighting's colors for the preview's tokens. */
export type HighlightSample = {
  fg: string;
  keyword: string;
  string: string;
  fn: string;
  comment: string;
  number: string;
  type: string;
};

/**
 * Each highlighting's colors for Appearance's code sample and its dots, light and dark, taken from
 * the @pierre/highlights theme files, so the picker can draw every one without loading them.
 */
const SAMPLES: Record<
  Exclude<CodeHighlightId, "base">,
  Record<"light" | "dark", HighlightSample>
> = {
  pierre: {
    light: {
      fg: "#0a0a0a",
      keyword: "#d32a61",
      string: "#199f43",
      fn: "#693acf",
      comment: "#737373",
      number: "#1ca1c7",
      type: "#a631be",
    },
    dark: {
      fg: "#fafafa",
      keyword: "#ff678d",
      string: "#5ecc71",
      fn: "#9d6afb",
      comment: "#737373",
      number: "#68cdf2",
      type: "#d568ea",
    },
  },
  "pierre-soft": {
    light: {
      fg: "#525252",
      keyword: "#ff678d",
      string: "#0dbe4e",
      fn: "#9d6afb",
      comment: "#8a8a8a",
      number: "#08c0ef",
      type: "#d568ea",
    },
    dark: {
      fg: "#d4d4d4",
      keyword: "#ff91a8",
      string: "#8cda94",
      fn: "#ba8ffd",
      comment: "#636363",
      number: "#96d9f6",
      type: "#e290f0",
    },
  },
  "pierre-vibrant": {
    light: {
      fg: "color(display-p3 0.039216 0.039216 0.039216)",
      keyword: "color(display-p3 0.834880 0.207921 0.387456)",
      string: "color(display-p3 0.259723 0.647032 0.276349)",
      fn: "color(display-p3 0.391345 0.215644 0.853560)",
      comment: "color(display-p3 0.450980 0.450980 0.450980)",
      number: "color(display-p3 0.246852 0.642335 0.817202)",
      type: "color(display-p3 0.660755 0.179954 0.815400)",
    },
    dark: {
      fg: "color(display-p3 0.980392 0.980392 0.980392)",
      keyword: "color(display-p3 0.994741 0.445201 0.573499)",
      string: "color(display-p3 0.451324 0.823458 0.446819)",
      fn: "color(display-p3 0.615613 0.445256 1.000000)",
      comment: "color(display-p3 0.450980 0.450980 0.450980)",
      number: "color(display-p3 0.452682 0.814110 0.989434)",
      type: "color(display-p3 0.829375 0.434619 0.954315)",
    },
  },
  "pierre-red-green": {
    light: {
      fg: "#0a0a0a",
      keyword: "#8836c7",
      string: "#215584",
      fn: "#5731a7",
      comment: "#737373",
      number: "#2182a1",
      type: "#a631be",
    },
    dark: {
      fg: "#fafafa",
      keyword: "#b969f3",
      string: "#97c4ff",
      fn: "#ba8ffd",
      comment: "#737373",
      number: "#96d9f6",
      type: "#e290f0",
    },
  },
  "pierre-blue-yellow": {
    light: {
      fg: "#0a0a0a",
      keyword: "#a631be",
      string: "#1e858e",
      fn: "#216cab",
      comment: "#737373",
      number: "#1a85d4",
      type: "#bd2e90",
    },
    dark: {
      fg: "#fafafa",
      keyword: "#d568ea",
      string: "#92dde4",
      fn: "#97c4ff",
      comment: "#737373",
      number: "#69b1ff",
      type: "#ea68bc",
    },
  },
  github: {
    light: {
      fg: "#1f2328",
      keyword: "#cf222e",
      string: "#0a3069",
      fn: "#8250df",
      comment: "#59636e",
      number: "#0550ae",
      type: "#953800",
    },
    dark: {
      fg: "#e6edf3",
      keyword: "#ff7b72",
      string: "#a5d6ff",
      fn: "#d2a8ff",
      comment: "#8b949e",
      number: "#79c0ff",
      type: "#79c0ff",
    },
  },
  catppuccin: {
    light: {
      fg: "#4c4f69",
      keyword: "#8839ef",
      string: "#40a02b",
      fn: "#1e66f5",
      comment: "#7c7f93",
      number: "#fe640b",
      type: "#df8e1d",
    },
    dark: {
      fg: "#cdd6f4",
      keyword: "#cba6f7",
      string: "#a6e3a1",
      fn: "#89b4fa",
      comment: "#9399b2",
      number: "#fab387",
      type: "#f9e2af",
    },
  },
  "rose-pine": {
    light: {
      fg: "#575279",
      keyword: "#286983",
      string: "#ea9d34",
      fn: "#d7827e",
      comment: "#9893a5",
      number: "#ea9d34",
      type: "#56949f",
    },
    dark: {
      fg: "#e0def4",
      keyword: "#3e8fb0",
      string: "#f6c177",
      fn: "#ea9a97",
      comment: "#6e6a86",
      number: "#f6c177",
      type: "#9ccfd8",
    },
  },
  solarized: {
    light: {
      fg: "#657b83",
      keyword: "#859900",
      string: "#2aa198",
      fn: "#268bd2",
      comment: "#93a1a1",
      number: "#d33682",
      type: "#cb4b16",
    },
    dark: {
      fg: "#839496",
      keyword: "#859900",
      string: "#2aa198",
      fn: "#268bd2",
      comment: "#586e75",
      number: "#d33682",
      type: "#cb4b16",
    },
  },
  everforest: {
    light: {
      fg: "#5c6a72",
      keyword: "#f85552",
      string: "#35a77c",
      fn: "#8da101",
      comment: "#939f91",
      number: "#df69ba",
      type: "#dfa000",
    },
    dark: {
      fg: "#d3c6aa",
      keyword: "#e67e80",
      string: "#83c092",
      fn: "#a7c080",
      comment: "#859289",
      number: "#d699b6",
      type: "#dbbc7f",
    },
  },
  gruvbox: {
    light: {
      fg: "#282828",
      keyword: "#9d0006",
      string: "#79740e",
      fn: "#79740e",
      comment: "#7c6f64",
      number: "#8f3e71",
      type: "#b57613",
    },
    dark: {
      fg: "#ebdbb2",
      keyword: "#fb4833",
      string: "#b8bb25",
      fn: "#b8bb25",
      comment: "#a89984",
      number: "#d3869b",
      type: "#fabd2e",
    },
  },
  kanagawa: {
    light: {
      fg: "#545464",
      keyword: "#766b90",
      string: "#6f894e",
      fn: "#4d699b",
      comment: "#8a8980",
      number: "#b35b79",
      type: "#5e857a",
    },
    dark: {
      fg: "#dcd7ba",
      keyword: "#957fb8",
      string: "#98bb6c",
      fn: "#7e9cd8",
      comment: "#727169",
      number: "#d27e99",
      type: "#6a9589",
    },
  },
  one: {
    light: {
      fg: "#383a42",
      keyword: "#a626a4",
      string: "#50a14f",
      fn: "#4078f2",
      comment: "#a0a1a7",
      number: "#986801",
      type: "#c18401",
    },
    dark: {
      fg: "#abb2bf",
      keyword: "#c678dd",
      string: "#98c379",
      fn: "#61afef",
      comment: "#7f838c",
      number: "#d19a66",
      type: "#e5c07b",
    },
  },
  vitesse: {
    light: {
      fg: "#393a34",
      keyword: "#ab5959",
      string: "#b56959",
      fn: "#59873a",
      comment: "#a0ada0",
      number: "#2f798a",
      type: "#2e808f",
    },
    dark: {
      fg: "#dbd7ca",
      keyword: "#cb7676",
      string: "#c98a7d",
      fn: "#80a665",
      comment: "#758575",
      number: "#4c9a91",
      type: "#5d99a9",
    },
  },
};

/** Match base's colors: the variables the page's base sets for its mode. */
const BASE_SAMPLE: HighlightSample = {
  fg: "var(--graffiti-syntax-fg)",
  keyword: "var(--graffiti-syntax-keyword)",
  string: "var(--graffiti-syntax-string)",
  fn: "var(--graffiti-syntax-fn)",
  comment: "var(--graffiti-syntax-comment)",
  number: "var(--graffiti-syntax-number)",
  type: "var(--graffiti-syntax-fn)",
};

/** A highlighting's sample colors, each following the page's light or dark mode. */
export function highlightSample(highlight: CodeHighlightId): HighlightSample {
  if (highlight === "base") {
    return BASE_SAMPLE;
  }
  const { light, dark } = SAMPLES[highlight];
  const both = (token: keyof HighlightSample) =>
    light[token] === dark[token] ? light[token] : `light-dark(${light[token]}, ${dark[token]})`;
  return {
    fg: both("fg"),
    keyword: both("keyword"),
    string: both("string"),
    fn: both("fn"),
    comment: both("comment"),
    number: both("number"),
    type: both("type"),
  };
}
