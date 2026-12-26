import { describe, expect, it } from "vite-plus/test";

import { cropWebp, setWebpCodec } from "./crop-webp.ts";
import { loadWebpCodecFromDisk } from "./load-webp-codec-from-disk.ts";

const crop = async (bytes: Uint8Array) =>
  await cropWebp(bytes, {
    width: 10,
    getCrop: (size) => ({ ...size, left: 0, top: 0 }),
  });

/** The start of a WebP that says how large it is, with no picture after it. */
const claimSize = (width: number, height: number) => {
  const bytes = new Uint8Array(64);
  const view = new DataView(bytes.buffer);

  bytes.set(new TextEncoder().encode("RIFF"), 0);
  bytes.set(new TextEncoder().encode("WEBPVP8X"), 8);
  view.setUint32(24, width - 1, true);
  view.setUint16(27, (height - 1) & 0xff_ff, true);
  view.setUint8(29, (height - 1) >>> 16);

  return bytes;
};

// What it cuts is tested where the app cuts a file's picture for its tile.
describe("cropWebp", () => {
  it("never opens a picture too large for a Worker", async () => {
    setWebpCodec(async () => {
      throw new Error("Opened it");
    });

    expect(await crop(claimSize(960, 16_383))).toBeNull();
    await expect(crop(claimSize(960, 1358))).rejects.toThrow("Opened it");
  });

  it("refuses what isn't a WebP, and one with nothing in it", async () => {
    setWebpCodec(loadWebpCodecFromDisk);

    await expect(crop(new TextEncoder().encode("<script>".repeat(10)))).rejects.toThrow(
      "Not a WebP picture",
    );
    await expect(crop(claimSize(960, 1358))).rejects.toThrow();
  });
});
