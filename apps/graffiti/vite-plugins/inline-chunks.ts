import type { Plugin } from "vite-plus";

const MAX_SIZE = 16 * 1024;

// VOID-WORKAROUND(inline-chunks): Void groups what the first page loads into a few files only when the config leaves
// `codeSplitting` unset, so this adds the option to Void's groups. Set `inlineChunks` in `vite.config.ts` instead once
// Void keeps its groups beside it (voidzero-dev/void#1473).
/**
 * Copies small shared chunks into the files that import them, so a page asks for fewer files. Above 16 KiB almost no
 * more files go away.
 */
export const inlineChunks = (): Plugin => ({
  name: "inline-chunks",
  apply: "build",
  applyToEnvironment: (environment) => environment.name === "client",
  outputOptions: {
    order: "post",
    handler: (output) => {
      if (typeof output.codeSplitting !== "object") {
        throw new Error("Void no longer groups the client's chunks");
      }

      return {
        ...output,
        codeSplitting: {
          ...output.codeSplitting,
          inlineChunks: {
            maxSize: MAX_SIZE,
            // A copied stylesheet can load after the rules meant to override it (vitejs/vite#24584).
            exclude: /\.css(?:\?|$)/,
          },
        },
      };
    },
  },
});
