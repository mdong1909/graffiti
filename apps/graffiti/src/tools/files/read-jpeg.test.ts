import { describe, expect, it } from "vite-plus/test";

import { readJpeg } from "./read-jpeg";

describe("readJpeg", () => {
  it("counts the colors and leaves out the EXIF rotation and the color profile", () => {
    const jpeg = [...START, ...EXIF, ...COLOR_PROFILE, ...ADOBE, ...FRAME, ...SCAN];

    expect(readJpeg(new Uint8Array(jpeg))).toEqual({
      components: 4,
      bytes: new Uint8Array([...START, ...ADOBE, ...FRAME, ...SCAN]),
    });
  });

  it("refuses what isn't a JPEG, or stops before its picture", () => {
    expect(readJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBeNull();
    expect(readJpeg(new Uint8Array([...START, ...FRAME]))).toBeNull();
    expect(readJpeg(new Uint8Array([...START, ...SCAN]))).toBeNull();
    expect(readJpeg(new Uint8Array([...START, 0xff, 0xe1, 0xff, 0xff, 1]))).toBeNull();
    expect(readJpeg(new Uint8Array())).toBeNull();
  });
});

const START = [0xff, 0xd8];
const EXIF = [0xff, 0xe1, 0, 4, 1, 2];
const COLOR_PROFILE = [0xff, 0xe2, 0, 4, 3, 4];
const ADOBE = [0xff, 0xee, 0, 4, 5, 6];
/** 8 bits, 16 by 32, four colors. */
const FRAME = [0xff, 0xc0, 0, 8, 8, 0, 32, 0, 16, 4];
const SCAN = [0xff, 0xda, 0, 2, 9, 9, 9];
