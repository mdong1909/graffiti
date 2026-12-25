import { describe, expect, it } from "vite-plus/test";

import { readUploadType, removeFileExtension } from "./file-types.ts";

const toBytes = (text: string) => Uint8Array.from(text, (character) => character.charCodeAt(0));

/** The box an iPhone's photo, a video and an AVIF all start with. */
const makeBox = (...brands: Array<string>) =>
  toBytes(
    `\0\0\0${String.fromCharCode(12 + brands.length * 4)}ftyp${brands[0]}\0\0\0\0${brands.slice(1).join("")}heic`,
  );

describe("readUploadType", () => {
  it("knows a PDF and each kind of photo by its first bytes", () => {
    expect(readUploadType(toBytes("%PDF-1.7"))).toBe("application/pdf");
    expect(readUploadType(toBytes("\u00FF\u00D8\u00FF\u00E1"))).toBe("image/jpeg");
    expect(readUploadType(toBytes("\u0089PNG\r\n\u001A\n"))).toBe("image/png");
    expect(readUploadType(toBytes("RIFF\0\0\0\0WEBPVP8 "))).toBe("image/webp");
    expect(readUploadType(makeBox("heic", "mif1"))).toBe("image/heic");
    expect(readUploadType(makeBox("mif1", "heic"))).toBe("image/heic");
  });

  it("refuses everything else, videos and pictures with scripts included", () => {
    for (const bytes of [
      toBytes(""),
      toBytes("<svg onload='alert(1)'>"),
      toBytes("<!doctype html>"),
      toBytes("GIF89a"),
      toBytes("RIFF\0\0\0\0WAVE"),
      makeBox("isom", "mp42"),
      makeBox("avif", "mif1"),
    ]) {
      expect(readUploadType(bytes)).toBeNull();
    }
  });
});

describe("removeFileExtension", () => {
  it("drops only the ending of a type that can be uploaded", () => {
    expect(removeFileExtension("IMG_0412.HEIC")).toBe("IMG_0412");
    expect(removeFileExtension("lease.v2.pdf")).toBe("lease.v2");
    expect(removeFileExtension("Block 4.5")).toBe("Block 4.5");
  });
});
