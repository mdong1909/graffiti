import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import { afterEach, describe, expect, it } from "vite-plus/test";

import { setHarfbuzzWasm } from "./fonts";

const WASM_PATH = createRequire(import.meta.url).resolve("harfbuzzjs/dist/harfbuzz.wasm");
// The package exports its wasm but not the loader beside it.
const LOADER_PATH = path.join(path.dirname(WASM_PATH), "harfbuzz.js");

afterEach(() => {
  Reflect.deleteProperty(globalThis, "__HARFBUZZ_MODULE_ARG__");
});

/**
 * Harfbuzz's loader as it runs in the built Worker: one bundled file has no `import.meta.url`, while
 * `nodejs_compat` still gives it Node's `process`. `vp dev` and Node have both, so they never show this.
 */
const importBundledHarfbuzz = async () => {
  const source = await readFile(LOADER_PATH, "utf8");
  const bundled = source.replaceAll("import.meta.url", "undefined");

  const loader: { default: () => Promise<{ wasmExports: WebAssembly.Exports }> } = await import(
    /* @vite-ignore */ `data:text/javascript;base64,${Buffer.from(bundled).toString("base64")}`
  );

  return loader.default;
};

describe("setHarfbuzzWasm", () => {
  it("starts harfbuzz in a built Worker, which has no file address to load from", async () => {
    const wasm = await readFile(WASM_PATH);

    setHarfbuzzWasm(await WebAssembly.compile(new Uint8Array(wasm)));

    const createHarfbuzz = await importBundledHarfbuzz();
    const { wasmExports } = await createHarfbuzz();

    expect(wasmExports.hb_shape).toBeTypeOf("function");
  });
});
