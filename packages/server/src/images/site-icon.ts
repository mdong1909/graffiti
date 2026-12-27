/**
 * Where a page says its icons are, the best first, then where sites keep one without saying. SVGs are left out, as
 * they can't be redrawn as a picture.
 */
export const listIconLinks = (html: string, pageUrl: string): Array<string> => {
  const named = [...html.matchAll(/<link\b[^>]*>/gi)]
    .flatMap(([tag]) => readIconLink(tag) ?? [])
    .sort((one, other) => other.size - one.size)
    .map(({ href }) => href);

  const urls = [...named, "/apple-touch-icon.png", "/favicon.ico"].flatMap((href) =>
    URL.canParse(href, pageUrl) ? [new URL(href, pageUrl).href] : [],
  );

  return [...new Set(urls)];
};

const readIconLink = (tag: string) => {
  const rel = readAttribute(tag, "rel").toLowerCase().split(/\s+/);
  const href = readAttribute(tag, "href");
  const isTouch = rel.some((word) => word.startsWith("apple-touch-icon"));

  if (
    href === "" ||
    (!isTouch && !rel.includes("icon")) ||
    /\.svg($|[?#])/i.test(href) ||
    readAttribute(tag, "type").includes("svg")
  ) {
    return null;
  }

  const size = Number.parseInt(readAttribute(tag, "sizes"), 10) || 0;

  // One for a phone's home screen is 180px unless it says, and is drawn to fill its square.
  return { href, size: isTouch ? Math.max(size, 180) + 1000 : size };
};

const readAttribute = (tag: string, name: string) => {
  const match = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, "i").exec(
    tag,
  );

  return (match?.[1] ?? match?.[2] ?? match?.[3] ?? "").trim().replaceAll("&amp;", "&");
};

/** The picture in an icon file. Null when it isn't one we can redraw, or it's too small to look right. */
export const readIcon = (bytes: Uint8Array): Uint8Array | null => {
  if (startsWith(bytes, ICO)) {
    return readLargestInIco(bytes);
  }

  if (startsWith(bytes, PNG)) {
    return isGoodPng(bytes) ? bytes : null;
  }

  const isPicture = startsWith(bytes, JPEG) || (startsWith(bytes, RIFF) && bytes[8] === 0x57);

  return isPicture ? bytes : null;
};

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];
const RIFF = [0x52, 0x49, 0x46, 0x46];
const ICO = [0, 0, 1, 0];

const MIN_SIDE = 48;
const MAX_SIDE = 4096;

const startsWith = (bytes: Uint8Array, start: ReadonlyArray<number>) =>
  bytes.length > 32 && start.every((byte, index) => bytes[index] === byte);

const isGoodPng = (bytes: Uint8Array) => {
  const view = toView(bytes);
  const sides = [view.getUint32(16), view.getUint32(20)];

  return sides.every((side) => side >= MIN_SIDE && side <= MAX_SIDE);
};

/** An .ico holds several pictures. Only its PNGs can be redrawn, and big ones nearly always are. */
const readLargestInIco = (bytes: Uint8Array) => {
  const view = toView(bytes);
  const count = Math.min(view.getUint16(4, true), Math.floor((bytes.length - 6) / 16));

  const pictures = Array.from({ length: count }, (_, index) => {
    const size = view.getUint32(6 + index * 16 + 8, true);
    const start = view.getUint32(6 + index * 16 + 12, true);

    return bytes.subarray(start, start + size);
  }).filter((picture) => startsWith(picture, PNG) && isGoodPng(picture));

  return (
    pictures.sort((one, other) => toView(other).getUint32(16) - toView(one).getUint32(16))[0] ??
    null
  );
};

const toView = (bytes: Uint8Array) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
