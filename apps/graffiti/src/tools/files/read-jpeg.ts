type Jpeg = {
  /** 1 for gray, 3 for color and 4 for print colors. */
  components: number;
  /** The picture without what a camera or an editor wrote beside it. */
  bytes: Uint8Array<ArrayBuffer>;
};

/**
 * Reads a JPEG's header. Its EXIF rotation and color profile are left out of `bytes`: a browser applies them, and a PDF
 * viewer goes by the PDF instead. Null when it isn't a JPEG that can be read.
 */
export const readJpeg = (bytes: Uint8Array): Jpeg | null => {
  if (bytes[0] !== 0xff || bytes[1] !== START_OF_IMAGE) {
    return null;
  }

  const kept = [bytes.subarray(0, 2)];
  let components = 0;
  let offset = 2;

  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      return null;
    }

    const marker = bytes[offset + 1];

    // A marker may have any number of these before it.
    if (marker === 0xff) {
      offset += 1;
      continue;
    }

    if (marker === START_OF_SCAN) {
      kept.push(bytes.subarray(offset));

      return components === 0 ? null : { components, bytes: join(kept) };
    }

    const end = offset + 2 + bytes[offset + 2] * 256 + bytes[offset + 3];

    if (isStartOfFrame(marker)) {
      components = bytes[offset + 9] ?? 0;
    }

    if (marker !== EXIF && marker !== COLOR_PROFILE) {
      kept.push(bytes.subarray(offset, end));
    }

    offset = end;
  }

  return null;
};

const START_OF_IMAGE = 0xd8;
const START_OF_SCAN = 0xda;
const EXIF = 0xe1;
const COLOR_PROFILE = 0xe2;

/** The other three in the range are tables. */
const isStartOfFrame = (marker: number) =>
  marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker);

const join = (parts: ReadonlyArray<Uint8Array>) => {
  const joined = new Uint8Array(parts.reduce((size, part) => size + part.length, 0));
  let offset = 0;

  for (const part of parts) {
    joined.set(part, offset);
    offset += part.length;
  }

  return joined;
};
