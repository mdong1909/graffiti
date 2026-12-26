import { createFontNotLoadedError, isFontNotLoadedError } from "./errors";

export type FontSource = {
  load: (file: string) => Promise<Uint8Array>;
};

/**
 * Fetches a path from the app's static assets, for example `c.env.ASSETS` in a Worker. Passed in so
 * this package never imports `void/*`.
 */
export type AssetFetcher = (path: string) => Promise<Response>;

/**
 * A Worker has no filesystem and the fonts (about 29 MB with the CJK faces) are too big to bundle,
 * so faces are fetched from `public/fonts` on first use. `loadFace` keeps the parsed face for the
 * life of the isolate.
 */
export const createAssetFontSource = (
  fetchAsset: AssetFetcher,
  basePath = "/fonts/",
): FontSource => {
  return {
    load: async (file) => {
      const response = await fetchAsset(`${basePath}${encodeURI(file)}`);

      if (!response.ok) {
        throw new Error(`Unable to load font ${file}: ${response.status}`);
      }

      return new Uint8Array(await response.arrayBuffer());
    },
  };
};

export type Face = {
  file: string;
  bytes: Uint8Array;
  unitsPerEm: number;
  ascent: number;
  descent: number;
  hasGlyph: (codePoint: number) => boolean;
  getAdvance: (codePoint: number) => number;
  shape: (text: string) => Array<ShapedGlyph>;
};

/**
 * Positions are in em units. `text` is what the glyph stands for when the PDF's text is copied.
 */
export type ShapedGlyph = {
  gid: number;
  text: string;
  xAdvance: number;
  xOffset: number;
  yOffset: number;
};

export type ParsedFont = {
  style: "normal" | "italic";
  weight: number;
  size: number;
  families: Array<string>;
};

const INTER_REGULAR = "inter-regular.ttf";
const INTER_MEDIUM = "inter-medium.ttf";
const INTER_SEMIBOLD = "inter-semibold.ttf";
const INTER_BOLD = "inter-bold.ttf";
const INTER_ITALIC = "inter-italic-variablefont_opsz,wght.ttf";
const CAVEAT = "caveat-regular.ttf";
const NOTO_SANS = "noto-sans.ttf";
const NOTO_JAPANESE = "noto-sans-japanese.ttf";
const NOTO_CHINESE = "noto-sans-chinese.ttf";
const NOTO_KOREAN = "noto-sans-korean.ttf";

const FALLBACK_TAIL = [NOTO_SANS, NOTO_JAPANESE, NOTO_CHINESE, NOTO_KOREAN];

const faceCache = new Map<string, Face>();
const pendingFaces = new Map<string, Promise<void>>();

/**
 * A Worker cannot read harfbuzz's wasm file from disk, so the app hands over the compiled module
 * and harfbuzz instantiates that instead. Call it before the first render. Node needs no call.
 *
 * VOID-WORKAROUND(harfbuzz-wasm): `patches/harfbuzzjs.patch` makes harfbuzzjs read its Emscripten
 * options from this global and, when it is set, not take the Worker for Node, whose way of finding the
 * wasm file fails in a built Worker. Drop both when harfbuzzjs takes a wasm module argument.
 */
export const setHarfbuzzWasm = (wasmModule: WebAssembly.Module) => {
  Reflect.set(globalThis, "__HARFBUZZ_MODULE_ARG__", {
    instantiateWasm: (
      imports: WebAssembly.Imports,
      receiveInstance: (instance: WebAssembly.Instance, module: WebAssembly.Module) => void,
    ) => {
      void WebAssembly.instantiate(wasmModule, imports).then((instance) => {
        receiveInstance(instance, wasmModule);
      });

      return {};
    },
  });
};

// Loaded on first use: harfbuzzjs instantiates its wasm while it is being imported, so a static import would
// run before the app has called `setHarfbuzzWasm`.
const loadHarfbuzz = () => import("harfbuzzjs");

// Loaded on first use too: it is large, and the Worker loads this file each time it starts.
const loadLibpdf = () => import("@libpdf/core");

const MISSING_GLYPH = 0;

/**
 * The text each glyph stands for. Glyphs shaped together share a cluster: a ligature is one glyph for
 * several characters, and an accent can be a glyph beside its letter. A character goes to its own glyph
 * when that was drawn, and what is left goes to the first glyph without one.
 */
const getGlyphTexts = (
  text: string,
  glyphs: Array<{ gid: number; cluster: number }>,
  getGlyphId: (codePoint: number) => number,
): Array<string> => {
  const starts = [...new Set(glyphs.map((glyph) => glyph.cluster))].sort((a, b) => a - b);
  const unclaimed = new Map(
    starts.map((start, index) => [start, Array.from(text.slice(start, starts[index + 1]))]),
  );

  const ownCharacters = glyphs.map(({ gid, cluster }) => {
    const characters = unclaimed.get(cluster) ?? [];
    const index = characters.findIndex((char) => getGlyphId(char.codePointAt(0) ?? 0) === gid);

    return index === -1 ? null : characters.splice(index, 1)[0];
  });

  return glyphs.map(({ gid, cluster }, index) => {
    // Every character the font lacks is drawn as this one box, so it can't stand for any of them.
    if (gid === MISSING_GLYPH) {
      return "\uFFFD";
    }

    return ownCharacters[index] ?? unclaimed.get(cluster)?.splice(0).join("") ?? "";
  });
};

const parseFace = (
  { PDF }: Awaited<ReturnType<typeof loadLibpdf>>,
  harfbuzz: Awaited<ReturnType<typeof loadHarfbuzz>>,
  file: string,
  bytes: Uint8Array,
): Face => {
  const { program } = PDF.create().embedFont(bytes);
  const scale = 1 / program.unitsPerEm;
  const hbFont = new harfbuzz.Font(new harfbuzz.Face(new harfbuzz.Blob(bytes)));

  const shape = (text: string): Array<ShapedGlyph> => {
    const buffer = new harfbuzz.Buffer();

    buffer.addText(text);
    buffer.guessSegmentProperties();
    harfbuzz.shape(hbFont, buffer);

    const infos = buffer.getGlyphInfos();
    const positions = buffer.getGlyphPositions();
    const texts = getGlyphTexts(
      text,
      infos.map((info) => ({ gid: info.codepoint, cluster: info.cluster })),
      (codePoint) => program.getGlyphId(codePoint),
    );

    return infos.map((info, index) => ({
      gid: info.codepoint,
      text: texts[index],
      xAdvance: positions[index].xAdvance * scale,
      xOffset: positions[index].xOffset * scale,
      yOffset: positions[index].yOffset * scale,
    }));
  };

  return {
    shape,
    file,
    bytes,
    unitsPerEm: program.unitsPerEm,
    ascent: program.ascent * scale,
    descent: Math.abs(program.descent) * scale,
    hasGlyph: (codePoint) => program.hasGlyph(codePoint),
    getAdvance: (codePoint) => program.getAdvanceWidth(program.getGlyphId(codePoint)) * scale,
  };
};

const getFace = (file: string): Face => {
  const face = faceCache.get(file);

  if (!face) {
    throw createFontNotLoadedError(file);
  }

  return face;
};

const loadFace = async (file: string, source: FontSource) => {
  if (faceCache.has(file)) {
    return;
  }

  // Concurrent renders that need the same face share one load, so a CJK file is read once.
  let pending = pendingFaces.get(file);

  if (!pending) {
    pending = (async () => {
      const [bytes, libpdf, harfbuzz] = await Promise.all([
        source.load(file),
        loadLibpdf(),
        loadHarfbuzz(),
      ]);

      faceCache.set(file, parseFace(libpdf, harfbuzz, file, bytes));
    })().finally(() => {
      pendingFaces.delete(file);
    });

    pendingFaces.set(file, pending);
  }

  await pending;
};

/**
 * Text measurement is synchronous (Konva lays text out while building the scene), but fonts load
 * asynchronously. A face is requested the first time a run needs it, so the render throws
 * `FontNotLoadedError`, this loads the face, and the whole render runs again. Renders must be
 * idempotent.
 */
export const withFonts = async <T>(
  source: FontSource,
  render: () => Promise<T> | T,
): Promise<T> => {
  for (;;) {
    try {
      return await render();
    } catch (error) {
      if (!isFontNotLoadedError(error)) {
        throw error;
      }

      await loadFace(error.file, source);
    }
  }
};

const splitFamilies = (value: string): Array<string> => {
  const families: Array<string> = [];
  const pattern = /\s*(?:"([^"]*)"|'([^']*)'|([^,]+?))\s*(?:,|$)/g;

  for (const match of value.matchAll(pattern)) {
    const family = match[1] ?? match[2] ?? match[3];

    if (family) {
      families.push(family.trim());
    }
  }

  return families;
};

export const parseFont = (font: string): ParsedFont => {
  const sizeMatch = /(^|\s)(\d+(?:\.\d+)?)px(?:\/[^\s]+)?\s+(.+)$/.exec(font);

  if (!sizeMatch) {
    throw new Error(`Unsupported font string: ${font}`);
  }

  const prefix = font.slice(0, sizeMatch.index);
  let weight = 400;
  let style: ParsedFont["style"] = "normal";

  for (const token of prefix.split(/\s+/)) {
    if (token === "italic" || token === "oblique") {
      style = "italic";
    } else if (token === "bold") {
      weight = 700;
    } else if (/^\d+$/.test(token)) {
      weight = Number(token);
    }
  }

  return {
    style,
    weight,
    size: Number(sizeMatch[2]),
    families: splitFamilies(sizeMatch[3]),
  };
};

const getInterFile = (weight: number, style: ParsedFont["style"]) => {
  if (style === "italic") {
    return INTER_ITALIC;
  }

  if (weight >= 700) {
    return INTER_BOLD;
  }

  if (weight >= 600) {
    return INTER_SEMIBOLD;
  }

  if (weight >= 500) {
    return INTER_MEDIUM;
  }

  return INTER_REGULAR;
};

const getFamilyFile = (family: string, parsed: ParsedFont): string => {
  switch (family.toLowerCase()) {
    case "caveat":
      return CAVEAT;
    case "noto sans":
      return NOTO_SANS;
    case "noto sans japanese":
      return NOTO_JAPANESE;
    case "noto sans chinese":
      return NOTO_CHINESE;
    case "noto sans korean":
      return NOTO_KOREAN;
    default:
      return getInterFile(parsed.weight, parsed.style);
  }
};

const getFontChain = (parsed: ParsedFont): Array<string> => {
  const files = parsed.families.map((family) => getFamilyFile(family, parsed));

  if (files.length === 0) {
    files.push(getInterFile(parsed.weight, parsed.style));
  }

  return [...new Set([...files, ...FALLBACK_TAIL])];
};

export type TextRun = {
  face: Face;
  glyphs: Array<ShapedGlyph>;
  width: number;
};

const isInvisible = (codePoint: number) => {
  return (
    codePoint < 0x20 ||
    (codePoint >= 0x7f && codePoint < 0xa0) ||
    codePoint === 0x20_0b ||
    codePoint === 0xfe_ff
  );
};

/**
 * Split text into runs of one face each, then shape every run. Each character takes the first face
 * in the chain that has a glyph for it, and falls back to the first face's missing-glyph box.
 */
export const layoutText = (
  text: string,
  parsed: ParsedFont,
): { runs: Array<TextRun>; width: number } => {
  const chain = getFontChain(parsed);
  const primary = getFace(chain[0]);
  const pieces: Array<{ face: Face; text: string }> = [];

  for (const char of text) {
    const codePoint = char.codePointAt(0) ?? 0;

    if (isInvisible(codePoint)) {
      continue;
    }

    let face = primary;

    if (!primary.hasGlyph(codePoint)) {
      for (const file of chain.slice(1)) {
        const candidate = getFace(file);

        if (candidate.hasGlyph(codePoint)) {
          face = candidate;
          break;
        }
      }
    }

    const last = pieces.at(-1);

    if (last && last.face === face) {
      last.text += char;
    } else {
      pieces.push({ face, text: char });
    }
  }

  const runs = pieces.map(({ face, text: runText }): TextRun => {
    const glyphs = face.shape(runText);

    return {
      face,
      glyphs,
      width: glyphs.reduce((total, glyph) => total + glyph.xAdvance, 0) * parsed.size,
    };
  });

  return { runs, width: runs.reduce((total, run) => total + run.width, 0) };
};

export const getPrimaryFace = (parsed: ParsedFont) => getFace(getFontChain(parsed)[0]);
