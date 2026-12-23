import { createRequire } from "node:module";

import type { Plugin } from "vite-plus";

import {
  EMOJI_GROUPS,
  emojibaseDataSchema,
  emojibaseShortcodesSchema,
  EMOJI_SHORTCODES_FILE,
  emojiSectionFile,
  emojiSections,
  emojiShortcodes,
} from "./shared/emoji-sections.ts";
import { EMOJIBASE_PATH } from "./shared/emojibase.ts";

const require = createRequire(import.meta.url);

/** Emojibase's English emoji, read once. */
let data: ReturnType<typeof emojiSections> | null = null;

function sections(): ReturnType<typeof emojiSections> {
  data ??= emojiSections(emojibaseDataSchema.parse(require("emojibase-data/en/data.json")));
  return data;
}

/** Every file the picker reads under `EMOJIBASE_PATH`, by name, built once on first use. */
let files: Map<string, string> | null = null;

function emojibaseFiles(): Map<string, string> {
  if (!files) {
    files = new Map([
      ...EMOJI_GROUPS.map((group): [string, string] => [
        emojiSectionFile(group),
        JSON.stringify(sections().get(group) ?? []),
      ]),
      [
        EMOJI_SHORTCODES_FILE,
        JSON.stringify(
          emojiShortcodes(
            ["github", "iamcal"].map((list) =>
              emojibaseShortcodesSchema.parse(require(`emojibase-data/en/shortcodes/${list}.json`)),
            ),
          ),
        ),
      ],
    ]);
  }
  return files;
}

/** How many emoji each section holds, so the picker can lay out a section before it loads. */
function sectionSizes(): Record<number, number> {
  return Object.fromEntries(
    EMOJI_GROUPS.map((group) => [group, sections().get(group)?.length ?? 0]),
  );
}

/**
 * Serves the emoji picker's Emojibase data from Graffiti's own origin (`EMOJIBASE_PATH`), as one
 * file per section and one of GitHub's and Slack's shortcodes, so the picker loads only the
 * sections it shows: built from `node_modules` in dev, and emitted as files in the client build,
 * so no browser fetches it from a CDN.
 */
export function emojibasePlugin(): Plugin {
  return {
    name: "graffiti:emojibase",
    config() {
      return {
        define: {
          "import.meta.env.EMOJI_SECTION_SIZES": JSON.stringify(JSON.stringify(sectionSizes())),
        },
      };
    },
    configureServer(server) {
      server.middlewares.use(EMOJIBASE_PATH, (request, response, next) => {
        const file = emojibaseFiles().get((request.url ?? "").slice(1));
        if (file === undefined || (request.method !== "GET" && request.method !== "HEAD")) {
          next();
          return;
        }
        response.setHeader("content-type", "application/json; charset=utf-8");
        response.setHeader("cache-control", "public, max-age=31536000, immutable");
        response.end(request.method === "HEAD" ? undefined : file);
      });
    },
    generateBundle() {
      if (this.environment.name !== "client") {
        return;
      }
      for (const [name, source] of emojibaseFiles()) {
        this.emitFile({ type: "asset", fileName: `${EMOJIBASE_PATH.slice(1)}/${name}`, source });
      }
    },
  };
}
