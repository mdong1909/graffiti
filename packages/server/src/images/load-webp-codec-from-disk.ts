import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const compile = async (file: string) =>
  await WebAssembly.compile(await readFile(require.resolve(`@jsquash/webp/codec/${file}`)));

/** For tests, which run in Node: hand it to `setWebpCodec`. */
export const loadWebpCodecFromDisk = async () => ({
  decoder: await compile("dec/webp_dec.wasm"),
  encoder: await compile("enc/webp_enc_simd.wasm"),
});
