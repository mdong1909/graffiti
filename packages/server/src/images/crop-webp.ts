/** The two halves of libwebp, compiled. */
type WebpCodec = {
  decoder: WebAssembly.Module;
  encoder: WebAssembly.Module;
};

type Size = {
  width: number;
  height: number;
};

type Crop = Size & {
  left: number;
  top: number;
};

type Pixels = Size & {
  /** Red, green, blue and alpha of each, a row at a time. */
  data: Uint8ClampedArray;
};

/** Each pixel takes 4 bytes, twice over while it's read, and a Worker has 128 MB for all it does. */
const MAX_PIXELS = 4_000_000;

const QUALITY = 80;

let loadCodec: (() => Promise<WebpCodec>) | undefined;
let loaded: ReturnType<typeof startCodec> | undefined;

/**
 * A Worker cannot compile wasm, so the app hands over the compiled modules. They are loaded with the first picture, not
 * each time the Worker starts.
 */
export const setWebpCodec = (load: () => Promise<WebpCodec>) => {
  loadCodec = load;
  loaded = undefined;
};

/**
 * Cuts a part out of a WebP picture and makes it `width` wide, or leaves it at its size when it's narrower. It runs here and not in
 * Cloudflare Images, which charges for each picture. Null when the picture is too large to open in a Worker; it throws when it isn't one.
 */
export const cropWebp = async (
  bytes: Uint8Array,
  { width, getCrop }: { width: number; getCrop: (size: Size) => Crop },
): Promise<Uint8Array | null> => {
  const size = readWebpSize(bytes);

  if (!size) {
    throw new Error("Not a WebP picture");
  }

  if (size.width * size.height > MAX_PIXELS) {
    return null;
  }

  loaded ??= startCodec();

  const { decode, encode } = await loaded.catch((error: unknown) => {
    // The next picture tries again.
    loaded = undefined;

    throw error;
  });
  const picture = await decode(new Uint8Array(bytes).buffer);
  const part = shrink(picture, getCrop(picture), width);

  return new Uint8Array(await encode(part, { quality: QUALITY }));
};

const startCodec = async () => {
  if (!loadCodec) {
    throw new Error("The WebP codec is not set. Call setWebpCodec() from the app's setup.");
  }

  const [{ decoder, encoder }, decoding, encoding] = await Promise.all([
    loadCodec(),
    import("@jsquash/webp/decode.js"),
    import("@jsquash/webp/encode.js"),
  ]);

  await Promise.all([
    decoding.init(instantiateFrom(decoder)),
    encoding.init(instantiateFrom(encoder)),
  ]);

  return {
    decode: async (bytes: ArrayBuffer): Promise<Pixels> => await decoding.default(bytes),
    encode: encoding.default,
  };
};

const instantiateFrom = (wasmModule: WebAssembly.Module) => ({
  instantiateWasm: (
    imports: WebAssembly.Imports,
    receiveInstance: (instance: WebAssembly.Instance) => void,
  ) => {
    const instance = new WebAssembly.Instance(wasmModule, imports);

    receiveInstance(instance);

    return instance.exports;
  },
});

/** The size a WebP says it has, read from its first bytes so a huge one is never opened. Null when it isn't a WebP. */
const readWebpSize = (bytes: Uint8Array): Size | null => {
  if (bytes.length < 30 || readText(bytes, 0) !== "RIFF" || readText(bytes, 8) !== "WEBP") {
    return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

  switch (readText(bytes, 12)) {
    case "VP8 ": {
      return {
        width: view.getUint16(26, true) & 0x3f_ff,
        height: view.getUint16(28, true) & 0x3f_ff,
      };
    }
    case "VP8L": {
      const packed = view.getUint32(21, true);

      return {
        width: (packed & 0x3f_ff) + 1,
        height: ((packed >>> 14) & 0x3f_ff) + 1,
      };
    }
    case "VP8X": {
      return {
        width: (view.getUint32(24, true) & 0xff_ff_ff) + 1,
        height: (view.getUint32(26, true) >>> 8) + 1,
      };
    }
    default: {
      return null;
    }
  }
};

const readText = (bytes: Uint8Array, start: number) =>
  String.fromCharCode(...bytes.subarray(start, start + 4));

/** Each new pixel is the average of the ones it covers, which keeps small text even. */
const shrink = (source: Pixels, crop: Crop, maxWidth: number) => {
  const scale = Math.min(1, maxWidth / crop.width);
  const width = Math.max(1, Math.round(crop.width * scale));
  const height = Math.max(1, Math.round(crop.height * scale));
  const columns = listCovered(crop.left, crop.width, width);
  const rows = listCovered(crop.top, crop.height, height);
  const data = new Uint8ClampedArray(width * height * 4);

  for (const [y, row] of rows.entries()) {
    for (const [x, column] of columns.entries()) {
      const sum = [0, 0, 0, 0];
      let total = 0;

      for (const { at: sourceY, weight: weightY } of row) {
        for (const { at: sourceX, weight: weightX } of column) {
          const weight = weightX * weightY;
          const from = (sourceY * source.width + sourceX) * 4;

          for (let channel = 0; channel < 4; channel += 1) {
            sum[channel] += source.data[from + channel] * weight;
          }

          total += weight;
        }
      }

      for (let channel = 0; channel < 4; channel += 1) {
        data[(y * width + x) * 4 + channel] = sum[channel] / total;
      }
    }
  }

  return { data, width, height, colorSpace: "srgb" as const };
};

/** For each of `count` new pixels, the old ones it covers from `start` on, and how much of each. */
const listCovered = (start: number, length: number, count: number) =>
  Array.from({ length: count }, (_, index) => {
    const from = start + (index * length) / count;
    const to = start + ((index + 1) * length) / count;
    const covered = [];

    for (let at = Math.floor(from); at < Math.min(Math.ceil(to), start + length); at += 1) {
      covered.push({ at, weight: Math.min(at + 1, to) - Math.max(at, from) });
    }

    return covered;
  });
