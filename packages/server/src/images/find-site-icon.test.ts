import { describe, expect, it } from "vite-plus/test";

import { findSiteIcon } from "./find-site-icon.ts";
import { listIconLinks, readIcon } from "./site-icon.ts";

const png = (side: number) => {
  const bytes = new Uint8Array(64);

  bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(bytes.buffer).setUint32(16, side);
  new DataView(bytes.buffer).setUint32(20, side);

  return bytes;
};

const ico = (...pictures: Array<Uint8Array>) => {
  const head = 6 + pictures.length * 16;
  const bytes = new Uint8Array(head + pictures.length * 64);
  const view = new DataView(bytes.buffer);

  view.setUint16(2, 1, true);
  view.setUint16(4, pictures.length, true);

  for (const [index, picture] of pictures.entries()) {
    view.setUint32(6 + index * 16 + 8, picture.length, true);
    view.setUint32(6 + index * 16 + 12, head + index * 64, true);
    bytes.set(picture, head + index * 64);
  }

  return bytes;
};

/** A web of these addresses, and which of them were asked for. */
const serve = (answers: Record<string, () => Response>) => {
  const asked: Array<string> = [];

  return {
    asked,
    fetcher: async (url: string) => {
      asked.push(url);

      return answers[url]?.() ?? new Response(null, { status: 404 });
    },
  };
};

const redirect = (location: string) => () =>
  new Response(null, { status: 302, headers: { location } });

describe("listIconLinks", () => {
  it("puts a phone's icon first, then the biggest, and leaves out SVGs", () => {
    const html = `
      <LINK rel="shortcut icon" href=/small.png sizes=32x32>
      <link rel='icon' href='big.png?a=1&amp;b=2' sizes='192x192'>
      <link rel="icon" type="image/svg+xml" href="/logo">
      <link rel="stylesheet" href="/style.css">
      <link href="https://cdn.lifts.com/touch.png" rel="apple-touch-icon">`;

    expect(listIconLinks(html, "https://lifts.com/en/")).toEqual([
      "https://cdn.lifts.com/touch.png",
      "https://lifts.com/en/big.png?a=1&b=2",
      "https://lifts.com/small.png",
      "https://lifts.com/apple-touch-icon.png",
      "https://lifts.com/favicon.ico",
    ]);
  });
});

describe("readIcon", () => {
  it("takes the largest picture out of an .ico", () => {
    expect(readIcon(ico(png(48), png(256), png(16)))).toEqual(png(256));
  });

  it("refuses ones too small, cut off, or not a picture", () => {
    const cutOff = ico(png(256)).subarray(0, 40);

    for (const bytes of [
      png(16),
      png(90_000),
      cutOff,
      new TextEncoder().encode("<html>".repeat(9)),
    ]) {
      expect(readIcon(bytes)).toBeNull();
    }
  });
});

describe("findSiteIcon", () => {
  it("follows the site to where it is, and takes the first icon that's good", async () => {
    const { fetcher } = serve({
      "https://lifts.com/": redirect("http://www.lifts.com/home"),
      "https://www.lifts.com/home": () => new Response('<link rel="icon" href="/tiny.png">'),
      "https://www.lifts.com/tiny.png": () => new Response(png(16)),
      "https://www.lifts.com/favicon.ico": () => new Response(ico(png(64))),
    });

    expect(await findSiteIcon("lifts.com", fetcher)).toEqual(png(64));
  });

  it("never asks a private address, wherever the site points", async () => {
    const { fetcher, asked } = serve({
      "https://lifts.com/": () =>
        new Response(
          '<link rel="icon" href="https://127.0.0.1/a.png"><link rel="icon" href="https://lifts.com:8443/b.png"><link rel="apple-touch-icon" href="/c.png">',
        ),
      "https://lifts.com/c.png": redirect("http://169.254.169.254/latest"),
    });

    expect(await findSiteIcon("lifts.com", fetcher)).toBeNull();
    expect(asked).toEqual([
      "https://lifts.com/",
      "https://lifts.com/c.png",
      "https://lifts.com/apple-touch-icon.png",
      "https://lifts.com/favicon.ico",
    ]);
  });

  it("refuses an icon that's too big, and stops following a site that goes round", async () => {
    const huge = new Uint8Array(1024 * 1024 + 1);

    huge.set(png(256));

    const big = serve({
      "https://lifts.com/": () => new Response(""),
      "https://lifts.com/favicon.ico": () => new Response(huge),
    });
    const round = serve({ "https://lifts.com/": redirect("/") });

    expect(await findSiteIcon("lifts.com", big.fetcher)).toBeNull();
    await expect(findSiteIcon("lifts.com", round.fetcher)).rejects.toThrow("didn't answer");
    expect(round.asked).toHaveLength(6);
  });
});
